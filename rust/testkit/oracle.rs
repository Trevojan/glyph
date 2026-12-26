//! The oracle, read by the tests of every crate.
//!
//! `node scripts/test-corpus.js --export-oracle` writes it at the commit under
//! test — `npm run check:rust` does, before `cargo test`: one JSON file per
//! declared source in `rust/target/oracle/`, and the answers of one JS module
//! per file in `rust/target/oracle-modules/`. A test that finds none fails and
//! names that command; it never passes empty.
//!
//! Shared by `#[path]` and not by a crate: it is test scaffolding, not the
//! engine, so `crate-graph.js` has no arrow to hold it to. It reads with
//! `glyph-json` and rebuilds trees with `glyph_util::tree`, so every crate that
//! includes it has both among its dev-dependencies.

#![allow(dead_code)]

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

/// The command that writes the oracle, named by every failure to find it.
pub const WRITE_IT: &str = "node scripts/test-corpus.js --export-oracle";

pub use glyph_json::{Json, parse};

/// What a test asks of a value it trusts: the answer, or a failure naming
/// the key.
pub trait Must {
    /// The string at `key`.
    fn s(&self, key: &str) -> &str;
    /// The array at `key`.
    fn a(&self, key: &str) -> &[Json];
    /// Every string this value holds, object keys included — what the JS
    /// export gathers when it answers a module over the case files.
    fn strings<'a>(&'a self, out: &mut Vec<&'a str>);
}

impl Must for Json {
    fn s(&self, key: &str) -> &str {
        self.get(key)
            .and_then(Json::str)
            .unwrap_or_else(|| panic!("no string at {key:?}"))
    }
    fn a(&self, key: &str) -> &[Json] {
        self.get(key)
            .and_then(Json::arr)
            .unwrap_or_else(|| panic!("no array at {key:?}"))
    }
    fn strings<'a>(&'a self, out: &mut Vec<&'a str>) {
        match self {
            Json::Str(s) => out.push(s),
            Json::Arr(a) => a.iter().for_each(|v| v.strings(out)),
            Json::Obj(kv) => kv.iter().for_each(|(k, v)| {
                out.push(k);
                v.strings(out);
            }),
            _ => {}
        }
    }
}

/// The repository, from the crate whose test includes this file.
fn repo() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("..")
}

fn read(path: &Path) -> Json {
    let text = fs::read_to_string(path).unwrap_or_else(|e| {
        panic!(
            "no oracle at {}: {e} — write it: {WRITE_IT}",
            path.display()
        )
    });
    parse(&text).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

/// Every case of the oracle, sorted by file name, held to
/// `.guidelines/.sources/corpus-snapshot.json`: as many cases as it counts, each with the
/// digest it records. An oracle written at another commit fails here instead of
/// answering for this one.
pub fn cases() -> &'static [Json] {
    static CASES: OnceLock<Vec<Json>> = OnceLock::new();
    CASES.get_or_init(|| {
        let dir = repo().join("rust").join("target").join("oracle");
        let mut files: Vec<PathBuf> = fs::read_dir(&dir)
            .unwrap_or_else(|e| panic!("no oracle at {}: {e} — write it: {WRITE_IT}", dir.display()))
            .filter_map(|e| e.ok().map(|e| e.path()))
            .filter(|p| p.extension().is_some_and(|x| x == "json"))
            .collect();
        files.sort();
        assert!(!files.is_empty(), "the oracle at {} is empty — write it: {WRITE_IT}", dir.display());
        let snap = read(&repo().join(".guidelines/.sources").join("corpus-snapshot.json"));
        let count = snap.get("count").and_then(Json::num).expect("the snapshot has no count") as usize;
        assert_eq!(files.len(), count,
                   "the oracle holds {} cases and the snapshot counts {count} — write it again: {WRITE_IT}",
                   files.len());
        let recorded = snap.get("cases").expect("the snapshot has no cases");
        files.iter().map(|f| {
            let case = read(f);
            let id = case.s("id").to_string();
            let (got, want) = (case.get("digest"), recorded.get(&id));
            for k in ["xml", "ast", "hgml"] {
                assert_eq!(got.and_then(|d| d.get(k)), want.and_then(|d| d.get(k)),
                           "{id}.{k}: the oracle is not the snapshot's — write it again: {WRITE_IT}");
            }
            case
        }).collect()
    })
}

/// The answers of one JS module: `rust/target/oracle-modules/<name>.json`.
pub fn module(name: &str) -> &'static Json {
    static MODULES: OnceLock<Mutex<HashMap<String, &'static Json>>> = OnceLock::new();
    let mut held = MODULES
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    held.entry(name.to_string()).or_insert_with(|| {
        let file = repo()
            .join("rust")
            .join("target")
            .join("oracle-modules")
            .join(format!("{name}.json"));
        Box::leak(Box::new(read(&file)))
    })
}

/// Every file the export writes — the case files, then the module answers —
/// with its text, for a test that holds the JSON reader and writer to them.
pub fn files() -> Vec<(PathBuf, String)> {
    let mut out = Vec::new();
    for dir in ["oracle", "oracle-modules"] {
        let dir = repo().join("rust").join("target").join(dir);
        let mut names: Vec<PathBuf> = fs::read_dir(&dir)
            .unwrap_or_else(|e| {
                panic!("no oracle at {}: {e} — write it: {WRITE_IT}", dir.display())
            })
            .filter_map(|e| e.ok().map(|e| e.path()))
            .filter(|p| p.extension().is_some_and(|x| x == "json"))
            .collect();
        names.sort();
        assert!(
            !names.is_empty(),
            "the oracle at {} is empty — write it: {WRITE_IT}",
            dir.display()
        );
        for f in names {
            let text = fs::read_to_string(&f).unwrap_or_else(|e| panic!("{}: {e}", f.display()));
            out.push((f, text));
        }
    }
    out
}

/// The envelope's checksum (`ck` in `scripts/core/emit-ast.js`): two FNV-1a
/// runs over UTF-16 code units, as the JS computes them — the XOR on signed
/// 32-bit integers and the product in a double, which drops low bits past
/// 2⁵³ before `>>> 0` keeps 32 of them. For the digests the tests compare;
/// glyph-envelope ports it for the engine.
pub fn ck(s: &str) -> String {
    fn uint32(x: f64) -> u32 {
        let m = x.trunc() % 4294967296.0;
        (if m < 0.0 { m + 4294967296.0 } else { m }) as u32
    }
    let (mut a, mut b): (u32, u32) = (0x811c9dc5, 0x01000193);
    for (i, c) in s.encode_utf16().enumerate() {
        let c = c as i32;
        a = uint32(f64::from((a as i32) ^ c) * 16777619.0);
        b = uint32(f64::from((b as i32) ^ (uint32(f64::from(c) + i as f64) as i32)) * 2246822507.0);
    }
    format!("{a:08x}{b:08x}")
}

/* ---- the parser's tree, as the export writes it (trees.json from ORD-0006,
parse.json from ORD-0007) ----
A tree is `{ nodes, segments }`: every node reachable from the segments,
once, in the order a pre-order walk first meets it, each with its fields in
the order `fieldsOf` names them, then `children` and `parent` as indices.
A segment is its children, or — in a full dump — an object with its own
fields too. A function where a value should be is `{ "function": name }`. */

use glyph_util::tree::{Diag, Emotion, Gloss, Id, Node, Segment, Span, Suggestion, Tree};

fn gloss_of(v: &Json) -> Gloss {
    match v {
        Json::Obj(kv) if kv.is_empty() => Gloss::Prototype,
        Json::Obj(kv)
            if kv.len() == 1 && kv[0].0 == "function" && kv[0].1 == Json::Str("Object".into()) =>
        {
            Gloss::Object
        }
        Json::Str(t) => Gloss::Text(t.clone()),
        v => panic!("not a gloss: {v:?}"),
    }
}
fn gloss_json(g: &Gloss) -> Json {
    match g {
        Gloss::Text(t) => Json::Str(t.clone()),
        Gloss::Prototype => Json::Obj(Vec::new()),
        Gloss::Object => Json::Obj(vec![("function".into(), Json::Str("Object".into()))]),
    }
}
fn mood_of(e: &Json) -> Emotion {
    Emotion {
        name: e.s("name").to_string(),
        gloss: gloss_of(e.get("gloss").expect("a mood's gloss")),
        order: e.get("order").map(index),
    }
}
fn mood_json(e: &Emotion) -> Json {
    let mut kv = vec![
        ("name".to_string(), Json::Str(e.name.clone())),
        ("gloss".to_string(), gloss_json(&e.gloss)),
    ];
    if let Some(o) = e.order {
        kv.push(("order".into(), Json::Num(o as f64)));
    }
    Json::Obj(kv)
}

const FIELDS: [&str; 29] = [
    "id",
    "raw",
    "tier",
    "canonical",
    "gloss",
    "alias",
    "autoClosed",
    "editorial",
    "origin",
    "chainElement",
    "slotName",
    "depth",
    "literal",
    "v",
    "form",
    "role",
    "text",
    "rawFence",
    "template",
    "isDef",
    "mode",
    "isDefinition",
    "expanded",
    "boundSlot",
    "fromSource",
    "species",
    "compositionDepth",
    "isBinder",
    "suggestion",
];

fn index(v: &Json) -> usize {
    v.num()
        .filter(|n| *n >= 0.0)
        .unwrap_or_else(|| panic!("not an index: {v:?}")) as usize
}

/// The tree a dump describes; node `i` is the dump's node `i`.
pub fn tree_of(dump: &Json) -> Tree<()> {
    let text = |v: &Json| {
        v.str()
            .unwrap_or_else(|| panic!("not a string: {v:?}"))
            .to_string()
    };
    let flag = |v: &Json| match v {
        Json::Bool(b) => *b,
        v => panic!("not a boolean: {v:?}"),
    };
    let maybe = |v: &Json| {
        if *v == Json::Null {
            None
        } else {
            Some(text(v))
        }
    };
    let nodes = dump
        .a("nodes")
        .iter()
        .map(|n| {
            let mut nd: Node<()> = Node::default();
            for (k, v) in n.obj().expect("a node is an object") {
                match k.as_str() {
                    "id" => nd.id = Some(index(v) as u64),
                    "raw" => nd.raw = Some(text(v)),
                    "tier" => nd.tier = Some(text(v)),
                    "canonical" => nd.canonical = Some(text(v)),
                    "gloss" => nd.gloss = Some(gloss_of(v)),
                    "alias" => nd.alias = Some(flag(v)),
                    "autoClosed" => nd.auto_closed = Some(flag(v)),
                    "editorial" => nd.editorial = Some(flag(v)),
                    "origin" => nd.origin = Some(maybe(v)),
                    "chainElement" => nd.chain_element = Some(flag(v)),
                    "slotName" => nd.slot_name = Some(flag(v)),
                    "depth" => nd.depth = Some(index(v)),
                    "literal" => nd.literal = Some(flag(v)),
                    "v" => nd.v = Some(text(v)),
                    "form" => nd.form = Some(text(v)),
                    "role" => nd.role = Some(text(v)),
                    "text" => nd.text = Some(flag(v)),
                    "rawFence" => nd.raw_fence = Some(flag(v)),
                    "template" => nd.template = Some(text(v)),
                    "isDef" => nd.is_def = Some(flag(v)),
                    "mode" => nd.mode = Some(text(v)),
                    "isDefinition" => nd.is_definition = Some(flag(v)),
                    "expanded" => nd.expanded = Some(flag(v)),
                    "boundSlot" => nd.bound_slot = Some(text(v)),
                    "fromSource" => nd.from_source = Some(flag(v)),
                    "species" => nd.species = Some(text(v)),
                    "compositionDepth" => nd.composition_depth = Some(v.num()),
                    "isBinder" => nd.is_binder = Some(flag(v)),
                    "suggestion" => {
                        nd.suggestion = Some(match v {
                            Json::Null => None,
                            v => Some(Suggestion {
                                name: v.s("name").to_string(),
                                how: v.s("how").to_string(),
                            }),
                        })
                    }
                    "logic" => nd.logic = Some(text(v)),
                    "emotions" => {
                        nd.emotions = v
                            .arr()
                            .expect("emotions are a list")
                            .iter()
                            .map(mood_of)
                            .collect()
                    }
                    "tok" => {
                        nd.tok = Some(Span {
                            k: text(v.get("k").expect("tok.k")),
                            s: index(v.get("s").expect("tok.s")),
                            e: index(v.get("e").expect("tok.e")),
                        })
                    }
                    "children" => {
                        nd.children = v
                            .arr()
                            .expect("children are a list")
                            .iter()
                            .map(index)
                            .collect()
                    }
                    "parent" => {
                        nd.parent = if *v == Json::Null {
                            None
                        } else {
                            Some(index(v))
                        }
                    }
                    k => panic!("a field the tree does not know: {k}"),
                }
            }
            nd
        })
        .collect();
    let segments = dump
        .a("segments")
        .iter()
        .map(|s| match s {
            Json::Arr(kids) => Segment {
                children: kids.iter().map(index).collect(),
                ..Default::default()
            },
            s => Segment {
                children: s.a("children").iter().map(index).collect(),
                mood: s.a("mood").iter().map(mood_of).collect(),
                auto_closed: index(s.get("autoClosed").expect("autoClosed")),
                breaks: index(s.get("breaks").expect("breaks")),
                cause: s.get("cause").and_then(Json::str).map(str::to_string),
                continues: s.get("continues") == Some(&Json::Bool(true)),
                is_return: s.get("isReturn") == Some(&Json::Bool(true)),
                pending_mode: s.get("pendingMode").map(|p| {
                    if *p == Json::Null {
                        None
                    } else {
                        Some(index(p))
                    }
                }),
            },
        })
        .collect();
    Tree { nodes, segments }
}

/// The dump of a tree, as the export writes one: `full` writes each segment
/// with its own fields, as parse.json does.
pub fn dump_of<X: Clone>(tree: &Tree<X>, full: bool) -> Json {
    let mut order: Vec<Id> = Vec::new();
    let mut at: HashMap<Id, usize> = HashMap::new();
    for sg in &tree.segments {
        let mut stack: Vec<Id> = sg.children.iter().rev().copied().collect();
        while let Some(id) = stack.pop() {
            if at.contains_key(&id) {
                continue;
            }
            at.insert(id, order.len());
            order.push(id);
            stack.extend(tree.nodes[id].children.iter().rev());
        }
    }
    let s = |v: &str| Json::Str(v.to_string());
    let num = |n: usize| Json::Num(n as f64);
    let nodes = order
        .iter()
        .map(|&id| {
            let nd = &tree.nodes[id];
            let mut kv: Vec<(String, Json)> = Vec::new();
            for f in FIELDS {
                let v = match f {
                    "id" => nd.id.map(|i| Json::Num(i as f64)),
                    "raw" => nd.raw.as_deref().map(s),
                    "tier" => nd.tier.as_deref().map(s),
                    "canonical" => nd.canonical.as_deref().map(s),
                    "gloss" => nd.gloss.as_ref().map(gloss_json),
                    "alias" => nd.alias.map(Json::Bool),
                    "autoClosed" => nd.auto_closed.map(Json::Bool),
                    "editorial" => nd.editorial.map(Json::Bool),
                    "origin" => nd
                        .origin
                        .as_ref()
                        .map(|o| o.as_deref().map_or(Json::Null, s)),
                    "chainElement" => nd.chain_element.map(Json::Bool),
                    "slotName" => nd.slot_name.map(Json::Bool),
                    "depth" => nd.depth.map(num),
                    "literal" => nd.literal.map(Json::Bool),
                    "v" => nd.v.as_deref().map(s),
                    "form" => nd.form.as_deref().map(s),
                    "role" => nd.role.as_deref().map(s),
                    "text" => nd.text.map(Json::Bool),
                    "rawFence" => nd.raw_fence.map(Json::Bool),
                    "template" => nd.template.as_deref().map(s),
                    "isDef" => nd.is_def.map(Json::Bool),
                    "mode" => nd.mode.as_deref().map(s),
                    "isDefinition" => nd.is_definition.map(Json::Bool),
                    "expanded" => nd.expanded.map(Json::Bool),
                    "boundSlot" => nd.bound_slot.as_deref().map(s),
                    "fromSource" => nd.from_source.map(Json::Bool),
                    "species" => nd.species.as_deref().map(s),
                    "compositionDepth" => nd
                        .composition_depth
                        .map(|d| d.map_or(Json::Null, Json::Num)),
                    "isBinder" => nd.is_binder.map(Json::Bool),
                    "suggestion" => nd.suggestion.as_ref().map(|g| {
                        g.as_ref().map_or(Json::Null, |g| {
                            Json::Obj(vec![("name".into(), s(&g.name)), ("how".into(), s(&g.how))])
                        })
                    }),
                    _ => unreachable!(),
                };
                if let Some(v) = v {
                    kv.push((f.to_string(), v));
                }
            }
            if let Some(l) = &nd.logic {
                kv.push(("logic".into(), s(l)));
            }
            if !nd.emotions.is_empty() {
                kv.push((
                    "emotions".into(),
                    Json::Arr(nd.emotions.iter().map(mood_json).collect()),
                ));
            }
            if let Some(t) = &nd.tok {
                kv.push((
                    "tok".into(),
                    Json::Obj(vec![
                        ("k".into(), s(&t.k)),
                        ("s".into(), num(t.s)),
                        ("e".into(), num(t.e)),
                    ]),
                ));
            }
            kv.push((
                "children".into(),
                Json::Arr(nd.children.iter().map(|c| num(at[c])).collect()),
            ));
            kv.push((
                "parent".into(),
                nd.parent.map_or(Json::Null, |p| {
                    at.get(&p).map_or(Json::Num(-1.0), |&i| num(i))
                }),
            ));
            Json::Obj(kv)
        })
        .collect();
    let segments = tree
        .segments
        .iter()
        .map(|sg| {
            let kids = Json::Arr(sg.children.iter().map(|c| num(at[c])).collect());
            if !full {
                return kids;
            }
            let mut kv = vec![
                ("children".to_string(), kids),
                (
                    "mood".into(),
                    Json::Arr(sg.mood.iter().map(mood_json).collect()),
                ),
                ("autoClosed".into(), num(sg.auto_closed)),
                ("breaks".into(), num(sg.breaks)),
                ("cause".into(), sg.cause.as_deref().map_or(Json::Null, s)),
            ];
            if sg.continues {
                kv.push(("continues".into(), Json::Bool(true)));
            }
            if sg.is_return {
                kv.push(("isReturn".into(), Json::Bool(true)));
            }
            if let Some(p) = sg.pending_mode {
                kv.push((
                    "pendingMode".into(),
                    p.map_or(Json::Null, |p| {
                        at.get(&p).map_or(Json::Num(-1.0), |&i| num(i))
                    }),
                ));
            }
            Json::Obj(kv)
        })
        .collect();
    Json::Obj(vec![
        ("nodes".into(), Json::Arr(nodes)),
        ("segments".into(), Json::Arr(segments)),
    ])
}

/// A diagnostic as the export records what a pass raised: the pt-BR pair,
/// the code, and the English pair or null.
pub fn diag_json(d: &Diag) -> Json {
    let s = |v: &str| Json::Str(v.to_string());
    let or_null = |v: &Option<String>| v.as_deref().map_or(Json::Null, s);
    Json::Obj(vec![
        ("sev".into(), s(&d.sev)),
        ("lab".into(), s(&d.lab)),
        ("msg".into(), s(&d.msg)),
        ("code".into(), s(&d.code)),
        ("enLab".into(), or_null(&d.en_lab)),
        ("enMsg".into(), or_null(&d.en_msg)),
    ])
}

/// A diagnostic of a body's parse, as the export records it: the JS hands the
/// expander `{ sev, lab, msg, code }`.
pub fn diag_of(v: &Json) -> Diag {
    Diag::new(v.s("sev"), v.s("lab"), v.s("msg").to_string(), v.s("code"))
}

/// SHA-256, hex: the snapshot's digests are its first 16 characters over a
/// projection's UTF-8 bytes. Written here, as FIPS 180-4 has it, since no
/// crate enters from outside.
pub fn sha256(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];
    let mut msg = data.to_vec();
    let bits = (data.len() as u64).wrapping_mul(8);
    msg.push(0x80);
    while msg.len() % 64 != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bits.to_be_bytes());
    for chunk in msg.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[4 * i],
                chunk[4 * i + 1],
                chunk[4 * i + 2],
                chunk[4 * i + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let mut v = h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7]
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [
                t1.wrapping_add(t2),
                v[0],
                v[1],
                v[2],
                v[3].wrapping_add(t1),
                v[4],
                v[5],
                v[6],
            ];
        }
        for i in 0..8 {
            h[i] = h[i].wrapping_add(v[i]);
        }
    }
    h.iter().map(|x| format!("{x:08x}")).collect()
}

/// The digest `corpus-snapshot.json` records for a case's projection.
pub fn snapshot_digest(id: &str, projection: &str) -> String {
    let snap = read(
        &repo()
            .join(".guidelines/.sources")
            .join("corpus-snapshot.json"),
    );
    snap.get("cases")
        .and_then(|c| c.get(id))
        .and_then(|c| c.get(projection))
        .and_then(Json::str)
        .unwrap_or_else(|| panic!("the snapshot has no {projection} digest for {id}"))
        .to_string()
}

/// The differences the Rust keeps from the JS by decision: the JS keeps its
/// answer until it leaves, the Rust answers right, and each difference is
/// named here and undone before the bytes are compared, so everything else
/// is still held byte for byte (O4, decided 2026-10-25).
pub mod known {
    use super::{Json, Must};
    use std::fs;
    use std::sync::OnceLock;

    /// EMS-004 ORD-0008 and ORD-0009, the Rust only (EX-1 b): every
    /// diagnostic carries a span, and the JS's carries one for five codes
    /// alone, never inside a template's body. The undo: `at` back to `null`
    /// on any object of a code the JS leaves without one, or that a body
    /// raised, wherever it sits in the value, so every other byte is still
    /// held.
    pub fn spans(rust: &Json) -> Json {
        undo_spans(rust, false)
    }

    /// `spans` over an envelope, whose diagnostics the JS writes with no
    /// `at` at all.
    pub fn spans_envelope(rust: &Json) -> Json {
        undo_spans(rust, true)
    }

    /// The same undo where the JS leaves `at` out, as `JSON.stringify` drops
    /// an `undefined`: the key goes with it.
    fn undo_spans(rust: &Json, drop: bool) -> Json {
        match rust {
            Json::Arr(a) => Json::Arr(a.iter().map(|v| undo_spans(v, drop)).collect()),
            Json::Obj(o) => {
                let spanned = o.iter().any(|(k, v)| match (k.as_str(), v) {
                    ("code", Json::Str(c)) => glyph_util::tree::spanned(c),
                    ("msg" | "message", Json::Str(m)) => m.starts_with(glyph_util::tree::IN_BODY),
                    _ => false,
                });
                Json::Obj(
                    o.iter()
                        .filter(|(k, _)| !(drop && spanned && k == "at"))
                        .map(|(k, v)| {
                            if spanned && k == "at" {
                                (k.clone(), Json::Null)
                            } else {
                                (k.clone(), undo_spans(v, drop))
                            }
                        })
                        .collect(),
                )
            }
            v => v.clone(),
        }
    }

    /// EMS-004 ORD-0007, the Rust only (PS-9 a): a PIN with no form and a PIN
    /// that pins nothing ask, and the JS says nothing of either. The undo in
    /// an envelope: the diagnostics of the two codes leave, and every other
    /// one stays where it was.
    pub fn pin_asks(rust: &Json) -> Json {
        let asks = |v: &Json| {
            matches!(
                v.get("code").and_then(Json::str),
                Some("PinWithoutForm" | "PinMatchesNothing")
            )
        };
        match rust {
            Json::Arr(a) => Json::Arr(a.iter().filter(|v| !asks(v)).map(pin_asks).collect()),
            Json::Obj(o) => Json::Obj(o.iter().map(|(k, v)| (k.clone(), pin_asks(v))).collect()),
            v => v.clone(),
        }
    }

    /// The same in the XML: the `<needs>` straight inside a `<pin>` leaves, and
    /// a `<pin>` that held nothing else closes on its own line again.
    pub fn pin_needs(rust: &str) -> String {
        let opens = |l: &str| l.trim_start().starts_with("<pin") && !l.ends_with("/>");
        let wants = |l: &str| {
            let t = l.trim_start();
            t == "<needs>the form of the pin</needs>"
                || (t.starts_with("<needs>the ") && t.ends_with(" it pins</needs>"))
        };
        let mut out: Vec<String> = Vec::new();
        let mut asked = false;
        for l in rust.split('\n') {
            if wants(l) && (asked || out.last().is_some_and(|p| opens(p))) {
                asked = true;
                continue;
            }
            if asked
                && l.trim_start() == "</pin>"
                && let Some(p) = out.last_mut().filter(|p| opens(p))
            {
                p.truncate(p.len() - 1);
                p.push_str("/>");
            } else {
                out.push(l.to_string());
            }
            asked = false;
        }
        out.join("\n")
    }

    /// O4, residual 1: the burn writes `;;` between two blocks where the JS
    /// writes the blank line. No other `.hgml` line is `;;` — a literal is
    /// quoted and a comment opens with `#` — so the undo reaches nothing else.
    pub fn semicolons(rust: &str) -> String {
        rust.split('\n')
            .map(|l| if l == ";;" { "" } else { l })
            .collect::<Vec<_>>()
            .join("\n")
    }

    /// EMS-004 ORD-0005, the Rust only (ST-6 a): a new Order of a series lands
    /// in its `open/`, and the JS writes it at the top. The undo in the line a
    /// bundle prints.
    pub fn landing(rust: &str) -> String {
        rust.replace("/open/ORD-", "/ORD-")
            .replace("\\open\\ORD-", "\\ORD-")
    }

    /// The burn of a fence (EMS-002 ORD-0045, the Rust only by F3 b): the
    /// Rust writes the open fence carrying what it holds — `[raw]` body
    /// `[/raw]`, `[logic-name]` its rules `[/logic]` — where the JS writes
    /// `[raw[/raw]` and `[logic-name[/logic]`. The declared burns it reaches.
    pub const FENCES: &[&str] = &[
        "N-14", "OC-02", "OC-03", "OC-04", "OC-07", "OC-09", "OC-12", "R-04", "R-05",
    ];

    /// The undo: each open fence back to the closed form the JS writes. A raw
    /// body cannot hold `[/raw]`, and a literal line opens with a quote, so
    /// the undo reaches nothing but a fence.
    pub fn fences(rust: &str) -> String {
        let mut out: Vec<String> = Vec::new();
        let lines: Vec<&str> = rust.split('\n').collect();
        let mut i = 0;
        while i < lines.len() {
            let line = lines[i];
            let t = line.trim_start_matches(' ');
            let pad = &line[..line.len() - t.len()];
            if let Some(body) = t.strip_prefix("[raw]") {
                // the body runs to the first `[/raw]`, on this line or a later one
                let rest = std::iter::once(body)
                    .chain(lines[i + 1..].iter().copied())
                    .collect::<Vec<_>>()
                    .join("\n");
                if let Some(end) = rest.find("[/raw]") {
                    let used = rest[..end].matches('\n').count();
                    let after = rest[end + 6..].split('\n').next().unwrap_or("");
                    out.push(format!("{pad}[raw[/raw]{after}"));
                    i += used + 1;
                    continue;
                }
            }
            if t.starts_with("[logic") && t.ends_with(']') && !t.contains("[/logic]") {
                let close = format!("{pad}[/logic]");
                if let Some(k) = lines[i + 1..].iter().position(|l| *l == close) {
                    out.push(format!("{pad}{}[/logic]", &t[..t.len() - 1]));
                    i += k + 2;
                    continue;
                }
            }
            out.push(line.to_string());
            i += 1;
        }
        out.join("\n")
    }

    /// O4, residual 2: inside a literal only the quote that opened it closes
    /// it, a line break as well, so the apostrophe reads as the backtick does.
    /// Each source of the oracle it reaches, with the tokens the decision
    /// gives it: the JS's for the same source written with backticks, the form
    /// and the closing named for the apostrophe.
    pub const QUOTES: &[(&str, &str)] = &[(
        "'a\nb'",
        r#"[{"k":"literal","v":"a\nb","s":0,"e":5,"form":"quote","closedBy":"quote"}]"#,
    )];

    /// The tokens residual 2 gives a named source.
    pub fn quotes(src: &str) -> Option<Json> {
        QUOTES
            .iter()
            .find(|(s, _)| *s == src)
            .map(|(_, t)| glyph_json::parse(t).expect("a named source's tokens"))
    }

    /// O4, residual 3: a bare word where a template parameter goes is refused
    /// by name, with the arguments as the author wrote them, quoted. Each probe
    /// of the oracle it reaches, with the diagnostics the decision gives it in
    /// both languages: the JS's, with a refusal naming each bare word in place
    /// of the silence or of `[?`.
    pub const BARE: &[(&str, &str)] = &[
        (
            "[--germinate a,b]",
            r#"{"pt":[{"sev":"fix","lab":"parâmetro não é literal","msg":"o 1º parâmetro de <code>[--germinate</code> recebeu <code>a</code>. Parâmetro de template é sempre literal: <code>[--germinate`a`,`b`]</code>.","code":"TemplateParamNotLiteral","at":null,"plain":"o 1º parâmetro de [--germinate recebeu a. Parâmetro de template é sempre literal: [--germinate`a`,`b`]."},{"sev":"fix","lab":"parâmetro não é literal","msg":"o 2º parâmetro de <code>[--germinate</code> recebeu <code>b</code>. Parâmetro de template é sempre literal: <code>[--germinate`a`,`b`]</code>.","code":"TemplateParamNotLiteral","at":null,"plain":"o 2º parâmetro de [--germinate recebeu b. Parâmetro de template é sempre literal: [--germinate`a`,`b`]."},{"sev":"ask","lab":"casa vazia","msg":"<code>alvo</code> over seeds (every aspect of a situation, being it good, bad or neutral)","code":"PlaceholderPending","at":null,"plain":"alvo over seeds (every aspect of a situation, being it good, bad or neutral)"},{"sev":"ask","lab":"casa vazia","msg":"<code>criterio</code> the external criterion to validate against","code":"PlaceholderPending","at":null,"plain":"criterio the external criterion to validate against"}],"en":[{"sev":"fix","lab":"parameter is not a literal","msg":"argument 1 of <code>[--germinate</code> got <code>a</code>. A template parameter is always a literal: <code>[--germinate`a`,`b`]</code>.","code":"TemplateParamNotLiteral","at":null,"plain":"argument 1 of [--germinate got a. A template parameter is always a literal: [--germinate`a`,`b`]."},{"sev":"fix","lab":"parameter is not a literal","msg":"argument 2 of <code>[--germinate</code> got <code>b</code>. A template parameter is always a literal: <code>[--germinate`a`,`b`]</code>.","code":"TemplateParamNotLiteral","at":null,"plain":"argument 2 of [--germinate got b. A template parameter is always a literal: [--germinate`a`,`b`]."},{"sev":"ask","lab":"empty field","msg":"<code>alvo</code> over seeds (every aspect of a situation, being it good, bad or neutral)","code":"PlaceholderPending","at":null,"plain":"alvo over seeds (every aspect of a situation, being it good, bad or neutral)"},{"sev":"ask","lab":"empty field","msg":"<code>criterio</code> the external criterion to validate against","code":"PlaceholderPending","at":null,"plain":"criterio the external criterion to validate against"}]}"#,
        ),
        (
            "[--reinforce rule,`why`]",
            r#"{"pt":[{"sev":"fix","lab":"parâmetro não é literal","msg":"o 1º parâmetro de <code>[--reinforce</code> recebeu <code>rule</code>. Parâmetro de template é sempre literal: <code>[--reinforce`rule`,`why`]</code>.","code":"TemplateParamNotLiteral","at":null,"plain":"o 1º parâmetro de [--reinforce recebeu rule. Parâmetro de template é sempre literal: [--reinforce`rule`,`why`]."},{"sev":"ask","lab":"casa vazia","msg":"<code>why</code> why it must hold, so it is not dropped later","code":"PlaceholderPending","at":null,"plain":"why why it must hold, so it is not dropped later"}],"en":[{"sev":"fix","lab":"parameter is not a literal","msg":"argument 1 of <code>[--reinforce</code> got <code>rule</code>. A template parameter is always a literal: <code>[--reinforce`rule`,`why`]</code>.","code":"TemplateParamNotLiteral","at":null,"plain":"argument 1 of [--reinforce got rule. A template parameter is always a literal: [--reinforce`rule`,`why`]."},{"sev":"ask","lab":"empty field","msg":"<code>why</code> why it must hold, so it is not dropped later","code":"PlaceholderPending","at":null,"plain":"why why it must hold, so it is not dropped later"}]}"#,
        ),
    ];

    /// The diagnostics residual 3 gives a named probe, in `lang`.
    pub fn bare(src: &str, lang: &str) -> Option<Json> {
        BARE.iter().find(|(s, _)| *s == src).map(|(_, d)| {
            glyph_json::parse(d)
                .expect("a named probe's diagnostics")
                .get(lang)
                .cloned()
                .expect("both languages")
        })
    }

    /// The envelope residual 3 gives a named probe: the JS's, its diagnostics
    /// the decided ones in the envelope's shape, `{code, severity, label,
    /// message}`.
    pub fn bare_envelope(src: &str, lang: &str, js: &Json) -> Option<Json> {
        let decided = bare(src, lang)?;
        let field = |g: &Json, k: &str| g.get(k).cloned().unwrap_or(Json::Null);
        let diags = Json::Arr(
            decided
                .arr()?
                .iter()
                .map(|g| {
                    Json::Obj(vec![
                        ("code".into(), field(g, "code")),
                        ("severity".into(), field(g, "sev")),
                        ("label".into(), field(g, "lab")),
                        ("message".into(), field(g, "plain")),
                    ])
                })
                .collect(),
        );
        let Json::Obj(kv) = js.clone() else {
            return None;
        };
        Some(Json::Obj(
            kv.into_iter()
                .map(|(k, v)| {
                    if k == "diagnostics" {
                        (k, diags.clone())
                    } else {
                        (k, v)
                    }
                })
                .collect(),
        ))
    }

    /// A mood whose innermost open command is a template (decided
    /// 2026-10-25, the Rust only): the JS throws, and the Rust answers the
    /// document. The bytes each named source takes, by oracle module (`parse`,
    /// `xml`, `ast`, `hgml`) and answer, from `testkit/known/template-moods.json`,
    /// read with the oracle's own engine and repository stores in place of the
    /// ones written there, so neither the version nor a store moving stales them.
    pub fn template_mood(src: &str, module: &str, key: &str) -> Option<Json> {
        template_moods()
            .get("sources")?
            .get(src)?
            .get(module)?
            .get(key)
            .cloned()
    }

    /// What the JS throws on every named source.
    pub fn template_mood_js() -> &'static str {
        template_moods().s("js")
    }

    /// How many sources are named.
    pub fn template_mood_sources() -> usize {
        template_moods()
            .get("sources")
            .and_then(Json::obj)
            .map_or(0, |s| s.len())
    }

    fn template_moods() -> &'static Json {
        static DATA: OnceLock<Json> = OnceLock::new();
        DATA.get_or_init(|| {
            let file = super::repo()
                .join("rust")
                .join("testkit")
                .join("known")
                .join("template-moods.json");
            let text =
                fs::read_to_string(&file).unwrap_or_else(|e| panic!("{}: {e}", file.display()));
            let written =
                glyph_json::parse(&text).unwrap_or_else(|e| panic!("{}: {e}", file.display()));
            let engine = super::module("ast").s("engine");
            let data = glyph_json::parse(&text.replace(written.s("engine"), engine))
                .expect("the engine replaced");
            /* the repository's stores, as any plain run of the envelope carries them */
            let plain = super::module("ast")
                .a("runs")
                .iter()
                .find(|r| {
                    r.get("full").and_then(|f| f.get("stores")).is_some()
                        && !["probeTemplates", "templates", "withRules", "expansions"]
                            .iter()
                            .any(|k| r.get(k).is_some())
                })
                .and_then(|r| r.get("full").and_then(|f| f.get("stores")).cloned())
                .expect("ast.json holds a run with the repository's stores");
            fn stores(v: Json, with: &Json) -> Json {
                match v {
                    Json::Obj(kv) => Json::Obj(
                        kv.into_iter()
                            .map(|(k, v)| {
                                if k == "stores" {
                                    (k, with.clone())
                                } else {
                                    (k, stores(v, with))
                                }
                            })
                            .collect(),
                    ),
                    Json::Arr(a) => Json::Arr(a.into_iter().map(|v| stores(v, with)).collect()),
                    v => v,
                }
            }
            stores(data, &plain)
        })
    }

    /// `spans` over a JSON text the Rust wrote, compact or indented by two,
    /// and over every string in it that is itself such a text (an envelope
    /// a protocol answer carries). A text that is not JSON comes back as it
    /// is.
    pub fn spans_text(rust: &str) -> String {
        fn undo_str(s: &str) -> Option<String> {
            let body = s.trim_end_matches('\n');
            if !body.starts_with('{') && !body.starts_with('[') {
                return None;
            }
            let parsed = glyph_json::parse(body).ok()?;
            let v = walk(undo_spans(&parsed, true));
            /* nothing undone: the text stays as the Rust wrote it */
            if v == parsed {
                return None;
            }
            let out = if body.contains("\n  ") {
                glyph_json::stringify_indent(&v, "  ")
            } else {
                glyph_json::stringify(&v)
            };
            Some(format!("{out}{}", &s[body.len()..]))
        }
        fn walk(v: Json) -> Json {
            match v {
                Json::Str(s) => Json::Str(undo_str(&s).unwrap_or(s)),
                Json::Arr(a) => Json::Arr(a.into_iter().map(walk).collect()),
                Json::Obj(kv) => Json::Obj(kv.into_iter().map(|(k, v)| (k, walk(v))).collect()),
                v => v,
            }
        }
        undo_str(rust).unwrap_or_else(|| rust.to_string())
    }

    /// The burn's two undos, `semicolons` and `fences`, over every string of
    /// a JSON answer that carries a burn.
    pub fn burn_json(rust: &str) -> String {
        fn walk(v: Json) -> Json {
            match v {
                Json::Str(s) => Json::Str(fences(&semicolons(&s))),
                Json::Arr(a) => Json::Arr(a.into_iter().map(walk).collect()),
                Json::Obj(kv) => Json::Obj(kv.into_iter().map(|(k, v)| (k, walk(v))).collect()),
                v => v,
            }
        }
        glyph_json::parse(rust)
            .map_or_else(|_| rust.to_string(), |v| glyph_json::stringify(&walk(v)))
    }
}
