//! glyph-protocol — Port of `scripts/glyph-protocol.js` — the oracle.
//!
//! One JSON request a line in, one JSON answer a line out. The exact specification
//! is the JS `answer(line)` function: given a request line, return the exact same
//! bytes it returns.

use glyph_burn::{BurnOpts, to_hgml};
use glyph_envelope::{AstOpts, ck, to_ast};
use glyph_inverse::{from_ast, from_xml};
use glyph_json::{Json, parse as parse_json, set, stringify};
use glyph_lex::{Token, classify, suggest, tokenize};
use glyph_logic::{expand_expr, free_vars, parse_logic};
use glyph_parse::pins::pins;
use glyph_parse::{Opts, parse};
use glyph_stores::{Context, Registered};
use glyph_util::tree::Thrown;
use glyph_version::VERSION;
use glyph_vocab::{
    ALIAS, CATS, EDITORIAL_ONLY, EMO, FRAMES, INSTR, LOGIC_OPS, META, MODE, Named, PUNCT, SESSION,
    STRUCT, derived, el_name,
};
use glyph_xml::to_xml;
use std::sync::Arc;

/// JSON-encode a single token for the tokenize response.
fn token_json(t: &Token) -> Json {
    let mut kv: Vec<(String, Json)> = vec![("k".into(), Json::Str(t.k.into()))];
    let mut put = |k: &str, v: Option<Json>| {
        if let Some(v) = v {
            kv.push((k.into(), v));
        }
    };
    put("v", t.v.clone().map(Json::Str));
    put("def", t.def.map(Json::Bool));
    put("body", t.body.clone().map(Json::Str));
    put("s", Some(Json::Num(t.s as f64)));
    put("e", Some(Json::Num(t.e as f64)));
    put("closed", t.closed.map(Json::Bool));
    put("mark", t.mark.as_deref().map(text));
    put("colon", t.colon.map(|c| Json::Num(c as f64)));
    put("stray", t.stray.map(Json::Bool));
    put("form", t.form.map(|f| Json::Str(f.into())));
    put("closedBy", t.closed_by.map(|f| Json::Str(f.into())));
    put("order", t.order.map(|o| Json::Num(o as f64)));
    put("unterminated", t.unterminated.map(Json::Bool));
    put("delim", t.delim.map(|d| Json::Str(d.into())));
    Json::Obj(kv)
}

/// JSON-encode a classification result.
fn class_json(c: &glyph_lex::Class) -> Json {
    let mut kv: Vec<(String, Json)> = vec![
        ("tier".into(), Json::Str(c.tier.into())),
        ("canonical".into(), Json::Str(c.canonical.clone())),
    ];
    if let Some(a) = c.alias {
        kv.push(("alias".into(), Json::Bool(a)));
    }
    if let Some(a) = &c.alias_of {
        kv.push(("aliasOf".into(), Json::Str(a.clone())));
    }
    match &c.gloss {
        glyph_lex::Gloss::Text(g) => kv.push(("gloss".into(), Json::Str(g.clone()))),
        glyph_lex::Gloss::Prototype => kv.push(("gloss".into(), Json::Obj(Vec::new()))),
        glyph_lex::Gloss::Absent => {}
    }
    if let Some(m) = c.merged {
        kv.push(("merged".into(), Json::Bool(m)));
    }
    if let Some(b) = &c.blend_id {
        kv.push(("blendId".into(), Json::Str(b.clone())));
    }
    Json::Obj(kv)
}

/// JSON-encode a suggestion result, or null if none.
fn suggest_json(s: Option<glyph_lex::Suggestion>) -> Json {
    s.map_or(Json::Null, |s| {
        Json::Obj(vec![
            ("name".into(), Json::Str(s.name.into())),
            ("dist".into(), Json::Num(0.0)),
            ("how".into(), Json::Str(s.how.into())),
        ])
    })
}

/// JSON-encode a parseLogic result.
fn parse_logic_json(lg: &glyph_logic::Logic) -> Json {
    let rule = |r: &glyph_logic::Rule| {
        let mut kv = vec![
            ("line".into(), Json::Num(r.line as f64)),
            ("source".into(), Json::Str(r.source.clone())),
            ("kind".into(), Json::Str(r.kind.into())),
        ];
        for (k, v) in [("name", &r.name), ("cond", &r.cond), ("then", &r.then)] {
            if let Some(v) = v {
                kv.push((k.into(), Json::Str(v.clone())));
            }
        }
        kv.extend([
            ("expr".into(), Json::Str(r.expr.clone())),
            ("reads".into(), Json::Str(r.reads.clone())),
            (
                "uses".into(),
                Json::Arr(r.uses.iter().map(|u| Json::Str(u.clone())).collect()),
            ),
        ]);
        Json::Obj(kv)
    };
    Json::Obj(vec![
        ("name".into(), Json::Str(lg.name.clone())),
        (
            "rules".into(),
            Json::Arr(lg.rules.iter().map(rule).collect()),
        ),
        (
            "gaps".into(),
            Json::Arr(
                lg.gaps
                    .iter()
                    .map(|g| {
                        Json::Obj(vec![
                            ("sev".into(), Json::Str(g.sev.into())),
                            ("lab".into(), Json::Str(g.lab.into())),
                            ("code".into(), Json::Str(g.code.into())),
                            ("msg".into(), Json::Str(g.msg.clone())),
                        ])
                    })
                    .collect(),
            ),
        ),
        (
            "missing".into(),
            Json::Arr(lg.missing.iter().map(|m| Json::Str(m.clone())).collect()),
        ),
    ])
}

/// JSON-encode a parse gap result.
fn gap_json(g: &glyph_parse::Gap) -> Json {
    let s = |v: &str| Json::Str(v.to_string());
    let mut kv = vec![("sev".into(), s(&g.sev)), ("lab".into(), s(&g.lab))];
    if g.code_first {
        kv.extend([("code".into(), s(&g.code)), ("msg".into(), s(&g.msg))]);
    } else {
        kv.extend([("msg".into(), s(&g.msg)), ("code".into(), s(&g.code))]);
    }
    if let Some((a, b)) = g.at {
        kv.push((
            "at".into(),
            Json::Obj(vec![
                ("s".into(), Json::Num(a as f64)),
                ("e".into(), Json::Num(b as f64)),
            ]),
        ));
    }
    kv.push(("plain".into(), s(&g.plain)));
    Json::Obj(kv)
}

/// JSON-encode a fromXML/fromAST result.
fn back_json(b: &glyph_inverse::Back) -> Json {
    Json::Obj(vec![
        ("src".into(), Json::Str(b.src.clone())),
        (
            "diag".into(),
            Json::Arr(
                b.diag
                    .iter()
                    .map(|d| {
                        Json::Obj(vec![
                            ("sev".into(), Json::Str(d.sev.into())),
                            ("code".into(), Json::Str(d.code.into())),
                            ("msg".into(), Json::Str(d.msg.clone())),
                        ])
                    })
                    .collect(),
            ),
        ),
    ])
}

/// Extract a string field from the request, defaulting to "" if not present or not a string.
fn str_field(req: &Json, name: &str) -> String {
    req.get(name)
        .and_then(Json::str)
        .map(|s| s.to_string())
        .unwrap_or_default()
}

fn text(v: &str) -> Json {
    Json::Str(v.to_string())
}

/// An object, its keys in the order the JS enumerates them.
fn object(rows: impl IntoIterator<Item = (String, Json)>) -> Json {
    let mut kv = Vec::new();
    rows.into_iter().for_each(|(k, v)| set(&mut kv, k, v));
    Json::Obj(kv)
}

fn strings(t: &[(&str, &str)]) -> Json {
    object(t.iter().map(|(k, v)| (k.to_string(), text(v))))
}

fn pairs(t: &[(&str, &str)]) -> Json {
    Json::Arr(
        t.iter()
            .map(|(a, b)| Json::Arr(vec![text(a), text(b)]))
            .collect(),
    )
}

fn named(t: &[(String, Named)]) -> Json {
    object(t.iter().map(|(k, n)| {
        (
            k.clone(),
            object([
                ("canonical".into(), text(n.canonical)),
                ("tier".into(), text(n.tier)),
            ]),
        )
    }))
}

/// `tables`: what the page reads off `GlyphCore`, what `classify` reads besides,
/// and the templates of these stores (EMS-002 ORD-0032).
fn tables(ctx: &Context) -> Json {
    let d = derived();
    let blends = ctx
        .rules
        .as_deref()
        .and_then(|r| r.get("rules"))
        .and_then(Json::arr)
        .unwrap_or(&[])
        .iter()
        .filter(|r| r.get("kind").and_then(Json::str) == Some("blend"))
        .cloned()
        .collect();
    Json::Obj(vec![
        ("VERSION".into(), text(VERSION)),
        (
            "CATS".into(),
            Json::Arr(
                CATS.iter()
                    .map(|c| {
                        object([
                            ("id".into(), text(c.id)),
                            ("label".into(), text(c.label)),
                            ("note".into(), text(c.note)),
                            ("items".into(), pairs(c.items)),
                        ])
                    })
                    .collect(),
            ),
        ),
        ("INSTR".into(), strings(INSTR)),
        ("ALIAS".into(), strings(ALIAS)),
        (
            "ALIAS_OF".into(),
            object(d.alias_of.iter().map(|(k, v)| {
                (
                    k.to_string(),
                    Json::Arr(v.iter().map(|a| text(a)).collect()),
                )
            })),
        ),
        ("STRUCT".into(), strings(STRUCT)),
        ("META".into(), strings(META)),
        ("MODE".into(), strings(MODE)),
        ("EMO".into(), strings(EMO)),
        ("SESSION".into(), strings(SESSION)),
        (
            "FRAMES".into(),
            object(FRAMES.iter().map(|(k, v)| {
                (
                    k.to_string(),
                    Json::Arr(v.iter().map(|x| text(x)).collect()),
                )
            })),
        ),
        (
            "EDITORIAL_ONLY".into(),
            object(
                EDITORIAL_ONLY
                    .iter()
                    .map(|(k, v)| (k.to_string(), Json::Num(*v))),
            ),
        ),
        ("PTBR".into(), strings(&d.ptbr)),
        ("CAT_OF".into(), strings(&d.cat_of)),
        ("LOGIC_OPS".into(), pairs(LOGIC_OPS)),
        ("PUNCT".into(), pairs(PUNCT)),
        ("ELEMENT_INPUT".into(), named(&d.element_input)),
        ("BLENDS".into(), Json::Arr(blends)),
        ("templates".into(), (*ctx.templates).clone()),
    ])
}

/// What a request brings, over the stores it is answered with: the templates that
/// differ, named by their digest (question 11 of the EMS-001 return, answered c).
/// Nothing of them stays. The context is made here and not by `Context::shared`, so
/// a template named `templates` stays a template.
fn over(ctx: &Context, differ: &Json) -> Result<Context, String> {
    let (Some(digest), Some(templates @ Json::Obj(kv))) = (
        differ.get("digest").and_then(Json::str),
        differ.get("templates"),
    ) else {
        return Err("differ: not a digest and templates".to_string());
    };
    if ck(&stringify(templates)) != digest {
        return Err("differ: the templates do not match their digest".to_string());
    }
    let mut merged = ctx.templates.obj().map(<[_]>::to_vec).unwrap_or_default();
    kv.iter()
        .for_each(|(k, v)| set(&mut merged, k.clone(), v.clone()));
    Ok(Context {
        templates: Arc::new(Json::Obj(merged)),
        rules: ctx.rules.clone(),
        expansions: ctx.expansions.clone(),
    })
}

/// Process a single request and return the response.
fn run(stores: &Context, req: &Json) -> Result<Json, String> {
    let brought = req.get("differ").map(|d| over(stores, d)).transpose()?;
    let ctx = brought.as_ref().unwrap_or(stores);
    // the engine registers the stores it answers with, as glyph-protocol.js
    // does when it runs as the engine (EMS-002 ORD-0008)
    let registered = Registered::of(ctx);
    let mut opts = Opts {
        registered: &registered,
        ..Opts::new(ctx)
    };

    // Set language if specified in request
    if req.get("lang").and_then(Json::str) == Some("en") {
        opts.en = true;
    }
    let session = req.get("session") != Some(&Json::Bool(false));
    opts.session = session;

    let call = str_field(req, "call");
    match call.as_str() {
        "tables" => Ok(tables(stores)),
        // the digest the page names what it merged by (EMS-004 ORD-0002, PG-1 c)
        "ck" => Ok(Json::Str(ck(&str_field(req, "text")))),
        "tokenize" => {
            let src = str_field(req, "src");
            Ok(Json::Arr(tokenize(&src).iter().map(token_json).collect()))
        }
        "classify" => {
            let name = str_field(req, "name");
            Ok(class_json(&classify(&name, ctx, session)))
        }
        "suggest" => {
            let name = str_field(req, "name");
            Ok(suggest_json(suggest(&name)))
        }
        "elName" => {
            let canonical = str_field(req, "canonical");
            let tier = str_field(req, "tier");
            let gloss = str_field(req, "gloss");
            let gloss_ref = if gloss.is_empty() {
                None
            } else {
                Some(gloss.as_str())
            };
            Ok(Json::Str(el_name(&canonical, &tier, gloss_ref)))
        }
        "parseLogic" => {
            let name = str_field(req, "name");
            let body = str_field(req, "body");
            Ok(parse_logic_json(&parse_logic(&name, &body)))
        }
        "expandExpr" => {
            let raw = str_field(req, "raw");
            Ok(Json::Str(expand_expr(&raw)))
        }
        "freeVars" => {
            let raw = str_field(req, "raw");
            Ok(Json::Arr(
                free_vars(&raw).into_iter().map(Json::Str).collect(),
            ))
        }
        "parse" => {
            let src = str_field(req, "src");
            // For toAST, default lang to "en" when not specified (per JS behavior)
            let ast_opts = Opts {
                en: req.get("lang").and_then(Json::str) != Some("pt"),
                session,
                registered: &registered,
                ..Opts::new(ctx)
            };
            let ast = to_ast(&src, &ast_opts, &AstOpts::default()).map_err(|Thrown(e)| e)?;
            let parse_result = parse(&src, &opts).map_err(|Thrown(e)| e)?;
            // the envelope stops at LIMITS.ast_depth; the count of the tree's
            // commands does not, as the page's status line counts them
            let tree = &parse_result.tree;
            let commands: usize = tree
                .segments
                .iter()
                .map(|sg| {
                    tree.walk(&sg.children)
                        .into_iter()
                        .filter(|&id| {
                            tree.nodes[id]
                                .canonical
                                .as_deref()
                                .is_some_and(|c| !c.is_empty())
                        })
                        .count()
                })
                .sum();
            Ok(Json::Obj(vec![
                ("ast".into(), ast),
                (
                    "gaps".into(),
                    Json::Arr(parse_result.gaps.iter().map(gap_json).collect()),
                ),
                ("commands".into(), Json::Num(commands as f64)),
            ]))
        }
        // what each command means, whole, for the page's vocabulary and hover: the
        // Rust's alone (EMS-004 ORD-0006, SC-3 a)
        "defs" => {
            let table = ctx.expansions.as_deref();
            let commands = table.and_then(|t| t.get("commands").or(Some(t)));
            let defs = commands.and_then(Json::obj).unwrap_or_default().iter();
            Ok(Json::Obj(
                defs.filter_map(|(name, x)| Some((name.clone(), x.get("def")?.clone())))
                    .collect(),
            ))
        }
        // what each PIN pins, for the hover on it: the Rust's alone, the JS
        // engine has no match to answer (EMS-004 ORD-0007, PS-8 c)
        "pins" => {
            let src = str_field(req, "src");
            let read = parse(&src, &opts).map_err(|Thrown(e)| e)?;
            let span = |id: usize| {
                read.tree.source_at(id).map_or(Json::Null, |(s, e)| {
                    Json::Obj(vec![
                        ("s".into(), Json::Num(s as f64)),
                        ("e".into(), Json::Num(e as f64)),
                    ])
                })
            };
            let said = |v: &Option<String>| v.as_deref().map_or(Json::Null, text);
            Ok(Json::Arr(
                pins(&read.tree)
                    .iter()
                    .map(|p| {
                        let types = p.types.iter().map(|(t, m)| {
                            Json::Obj(vec![
                                ("type".into(), text(t)),
                                (
                                    "pins".into(),
                                    Json::Arr(m.iter().map(|&id| span(id)).collect()),
                                ),
                            ])
                        });
                        Json::Obj(vec![
                            ("at".into(), span(p.id)),
                            ("nth".into(), Json::Num(p.nth as f64)),
                            ("form".into(), said(&p.form)),
                            ("selector".into(), said(&p.selector)),
                            ("limit".into(), said(&p.limit)),
                            ("types".into(), Json::Arr(types.collect())),
                        ])
                    })
                    .collect(),
            ))
        }
        "toXML" => {
            let src = str_field(req, "src");
            let describe = req.get("describe") == Some(&Json::Bool(true));
            let xml = to_xml(&src, &opts, describe).map_err(|Thrown(e)| e)?;
            Ok(Json::Str(xml))
        }
        "toAST" => {
            let src = str_field(req, "src");
            let projection = str_field(req, "projection");
            let ast_opts = if projection == "panel" {
                AstOpts {
                    panel: true,
                    ..AstOpts::default()
                }
            } else {
                AstOpts::default()
            };
            // Default to en for toAST when lang not specified
            let ast_opts_lang = Opts {
                en: req.get("lang").and_then(Json::str) != Some("pt"),
                session,
                registered: &registered,
                ..Opts::new(ctx)
            };
            to_ast(&src, &ast_opts_lang, &ast_opts).map_err(|Thrown(e)| e)
        }
        "toHGML" => {
            let src = str_field(req, "src");
            let hgml = to_hgml(
                &src,
                &BurnOpts {
                    parse: &opts,
                    keep_text: false,
                },
            )
            .map_err(|Thrown(e)| e)?;
            Ok(Json::Str(hgml))
        }
        "fromXML" => {
            let xml = str_field(req, "xml");
            let back = from_xml(&xml).map_err(|Thrown(e)| e)?;
            Ok(back_json(&back))
        }
        // the way back the plane writes by (EMS-004 ORD-0001): the envelope
        // travels as itself, and an absent one reads as one that is not
        "fromAST" => Ok(back_json(&from_ast(req.get("ast").unwrap_or(&Json::Null)))),
        _ => Err("no such call".to_string()),
    }
}

/// Answer a single JSON request line, returning the exact bytes the JS returns.
pub fn answer(line: &str) -> String {
    answer_in(Context::repository(), line)
}

/// The same answer, from the stores of a given context: ORD-0013, the engine
/// installed on a user's machine answers with the stores that live there.
pub fn answer_in(ctx: &Context, line: &str) -> String {
    let req = match parse_json(line) {
        Ok(r) => r,
        Err(_) => {
            return stringify(&Json::Obj(vec![(
                "thrown".into(),
                Json::Str("bad request".into()),
            )]));
        }
    };

    // Validate that it's a JSON object
    if !matches!(req, Json::Obj(_)) {
        return stringify(&Json::Obj(vec![(
            "thrown".into(),
            Json::Str("bad request".into()),
        )]));
    }

    match run(ctx, &req) {
        Ok(result) => stringify(&Json::Obj(vec![("ok".into(), result)])),
        Err(msg) => stringify(&Json::Obj(vec![("thrown".into(), Json::Str(msg))])),
    }
}
