//! glyph-cli — Port of `scripts/glyph-cli.js` — flag for flag (M11).
//!
//! EMS-001 ORD-0008, the first binary: with no argument, `glyph` reads Glyph
//! on stdin and writes the XML, and nothing else — the bytes `toXML` answers,
//! with no line after them. Where the JS throws, the binary writes the JS's
//! message to stderr and exits 1, as node does on an uncaught throw.
//!
//! EMS-001 ORD-0012, flag parity: with arguments, the command line of
//! `glyph-cli.js` — `--xml --ast --diag --hgml --expand --from-xml`, the source
//! on argv or by `--file`, and `--bundle` with `--out` and `--zip` — answering its bytes,
//! read with the repository's three stores. The moment a bundle carries is
//! SOURCE_DATE_EPOCH's when it is set, and the zip's time is UTC (question 16
//! of the EMS-001 return).

use glyph_burn::{BurnOpts, to_hgml};
use glyph_envelope::{AstOpts, to_ast};
use glyph_json::{Json, number, stringify_indent};
use glyph_parse::{Opts, parse};
use glyph_stores::{Context, Registered, atoms_of, depth_of, formula_of, species_of};
use glyph_util::tree::Thrown;
use glyph_xml::to_xml;
use std::io::{Read, Write};
use std::path::Path;

/// What the run writes, and how it ends: `console.log`, `console.error` and
/// `process.exit`, as the JS makes them.
struct Out {
    out: Vec<u8>,
    err: Vec<u8>,
}

impl Out {
    fn log(&mut self, s: &str) {
        self.out.extend_from_slice(s.as_bytes());
        self.out.push(b'\n');
    }
    fn error(&mut self, s: &str) {
        self.err.extend_from_slice(s.as_bytes());
        self.err.push(b'\n');
    }
    fn exit(self, code: i32) -> ! {
        let mut o = std::io::stdout().lock();
        let mut e = std::io::stderr().lock();
        let _ = o.write_all(&self.out).and_then(|_| o.flush());
        let _ = e.write_all(&self.err).and_then(|_| e.flush());
        std::process::exit(code)
    }
    /// An uncaught throw: node prints it and exits 1.
    fn thrown(mut self, kind: &str, Thrown(msg): Thrown) -> ! {
        self.error(&format!("{kind}: {msg}"));
        self.exit(1)
    }
}

mod app;
mod coherence;
mod positions;
mod repair;
mod series;
mod surface;

fn main() {
    let argv: Vec<String> = std::env::args_os()
        .skip(1)
        .map(|a| a.to_string_lossy().into_owned())
        .collect();
    if let Some(code) = app::route(&argv) {
        std::process::exit(code);
    }
    if argv.is_empty() && std::io::IsTerminal::is_terminal(&std::io::stdin()) && cfg!(windows) {
        std::process::exit(app::double_click());
    }
    if argv.is_empty() {
        let mut bytes = Vec::new();
        if std::io::stdin().read_to_end(&mut bytes).is_ok() && !bytes.is_empty() {
            return first_binary(&String::from_utf8_lossy(&bytes));
        }
        /* the installed copy has no console, so no terminal on its stdin */
        if app::is_installed_copy() {
            std::process::exit(app::double_click());
        }
    }
    cli(argv)
}

/// The options of every parse here: the CLI registers the repository's stores
/// before it reads, as `glyph-cli.js` does, so a template's body is parsed with
/// them (EMS-002 ORD-0008).
fn registered(ctx: &Context) -> Opts<'_> {
    Opts {
        registered: Registered::repository(),
        ..Opts::new(ctx)
    }
}

/// ORD-0008: the XML of stdin, and nothing after it.
fn first_binary(src: &str) {
    match to_xml(src, &registered(Context::repository()), false) {
        Ok(xml) => Out {
            out: xml.into_bytes(),
            err: Vec::new(),
        }
        .exit(0),
        Err(thrown) => Out {
            out: Vec::new(),
            err: Vec::new(),
        }
        .thrown("TypeError", thrown),
    }
}

/// `LOOKS_LIKE_PATH`: no bracket anywhere, and an extension of a source or a
/// separator after the first character. Used only to refuse.
fn looks_like_path(s: &str) -> bool {
    if s.is_empty() || s.contains(['[', ']']) {
        return false;
    }
    let lower = s.to_lowercase();
    let ext = ["pgml", "glyph", "gly", "txt", "md", "hgml", "xml", "json"]
        .iter()
        .any(|e| lower.len() > e.len() + 1 && lower.ends_with(&format!(".{e}")));
    ext || s.char_indices().skip(1).any(|(_, c)| c == '/' || c == '\\')
}

/// `path.normalize` of the platform the binary runs on, for the paths it
/// prints: the JS prints what `path.join` gives.
fn normalize(p: &str) -> String {
    let win = cfg!(windows);
    let sep = if win { '\\' } else { '/' };
    let is_sep = |c: char| c == '/' || (win && c == '\\');
    let mut rest = p;
    let mut prefix = String::new();
    if win
        && rest.len() >= 2
        && rest.as_bytes()[1] == b':'
        && rest.as_bytes()[0].is_ascii_alphabetic()
    {
        prefix = rest[..2].to_string();
        rest = &rest[2..];
    }
    let rooted = rest.starts_with(is_sep);
    let trailing = rest.len() > 1 && rest.ends_with(is_sep);
    let mut parts: Vec<&str> = Vec::new();
    for seg in rest.split(is_sep) {
        match seg {
            "" | "." => {}
            ".." if parts.last().is_some_and(|l| *l != "..") => {
                parts.pop();
            }
            ".." if rooted => {}
            s => parts.push(s),
        }
    }
    let mut out = prefix;
    if rooted {
        out.push(sep);
    }
    out.push_str(&parts.join(&sep.to_string()));
    if out.is_empty() {
        out.push('.');
    } else if trailing && !parts.is_empty() {
        out.push(sep);
    }
    out
}

/// `path.join(dir, name)`.
fn join(dir: &str, name: &str) -> String {
    normalize(&if dir.is_empty() {
        name.to_string()
    } else {
        format!("{dir}/{name}")
    })
}

/// The moment of the emission, in milliseconds: SOURCE_DATE_EPOCH's when it
/// is digits alone, and now otherwise.
fn moment() -> f64 {
    match std::env::var("SOURCE_DATE_EPOCH") {
        Ok(e) if !e.is_empty() && e.bytes().all(|b| b.is_ascii_digit()) => {
            e.parse::<f64>().unwrap_or(f64::INFINITY) * 1000.0
        }
        _ => std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as f64)
            .unwrap_or(0.0),
    }
}

/// The configuration an Order carries, written whole beside the schema: of whom
/// it is, and its digest.
fn configured(xml: &mut String, of: String, engine: &str, text: &str) -> (String, String) {
    let digest = glyph_envelope::ck(text);
    let body = text
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    let line = format!(
        "  <configuration of=\"{of}\" digest=\"{digest}\" engine=\"{engine}\">{body}</configuration>"
    );
    let mut lines: Vec<&str> = xml.split('\n').collect();
    let at = lines
        .iter()
        .position(|l| *l == "  </schema>")
        .or_else(|| lines.iter().position(|l| *l == "  <schema/>"))
        .unwrap_or(0);
    lines.insert(at + 1, &line);
    *xml = lines.join("\n");
    (of, digest)
}

fn cli(argv: Vec<String>) {
    let mut o = Out {
        out: Vec::new(),
        err: Vec::new(),
    };
    let ctx = Context::repository();
    let opts = registered(ctx);
    let mut mode = "xml";
    let mut src: Vec<String> = Vec::new();
    let (mut file, mut bundle, mut out_dir): (Option<String>, bool, Option<String>) =
        (None, false, None);
    let mut zip = false;
    let (mut repair_it, mut yes) = (false, false);
    let (mut over, mut title): (Option<String>, Option<String>) = (None, None);
    let mut i = 0;
    while i < argv.len() {
        let a = argv[i].as_str();
        match a {
            "--ast" | "--xml" | "--diag" | "--expand" | "--hgml" | "--from-xml" => {
                mode = &argv[i][2..]
            }
            "--file" | "-f" => {
                i += 1;
                file = argv.get(i).cloned();
            }
            "--bundle" => bundle = true,
            "--zip" => zip = true,
            // the version a plugin asks before it hands a bundle over (EMS-002 ORD-0041)
            "--version" => {
                o.log(glyph_version::VERSION);
                o.exit(0);
            }
            // the repair queue and its moves, the Rust's alone (EMS-002 ORD-0042)
            "--repair" if i == 0 => {
                let said = repair::run(&argv[i + 1..]);
                said.out.iter().for_each(|l| o.log(l));
                said.err.iter().for_each(|l| o.error(l));
                o.exit(said.code);
            }
            // what a refused bundle offers, and its confirmation (EMS-002 ORD-0042)
            "--repair" => repair_it = true,
            "--yes" => yes = true,
            // an Order saved over another, and a series started (EMS-004 ORD-0005)
            "--over" => {
                i += 1;
                over = Some(argv.get(i).cloned().unwrap_or_default());
            }
            "--new-series" => {
                i += 1;
                title = Some(argv.get(i).cloned().unwrap_or_default());
            }
            // the coherence between Orders, the Rust's alone (EMS-002 ORD-0040)
            "--check" => {
                let (said, code) = coherence::check(argv.get(i + 1).map_or("", String::as_str));
                if code == 2 {
                    o.error(&said);
                } else {
                    o.log(&said);
                }
                o.exit(code);
            }
            "--out" => {
                i += 1;
                out_dir = argv.get(i).cloned();
            }
            _ if a.starts_with("--file=") => file = Some(a[7..].to_string()),
            _ => src.push(argv[i].clone()),
        }
        i += 1;
    }
    if let Some(title) = &title {
        let said = surface::new_series(title, out_dir.as_deref().unwrap_or("."));
        said.out.iter().for_each(|l| o.log(l));
        said.err.iter().for_each(|l| o.error(l));
        o.exit(said.code);
    }
    let mut input = src.join(" ");

    if let Some(f) = &file {
        if !input.is_empty() {
            o.error("--file e uma fonte na linha de comando ao mesmo tempo: escolha uma.");
            o.exit(2);
        }
        if f.is_empty() {
            o.error("--file sem caminho.");
            o.exit(2);
        }
        match std::fs::read(f) {
            Ok(bytes) => input = String::from_utf8_lossy(&bytes).into_owned(),
            Err(e) => {
                o.error(&format!("não consegui ler {f}: {e}"));
                o.exit(2);
            }
        }
        // a BOM survives the read and would reach the tokenizer as content
        if input.starts_with('\u{FEFF}') {
            input.drain(..3);
        }
    } else if mode != "expand"
        && !input.is_empty()
        && looks_like_path(&input)
        && Path::new(&input).exists()
    {
        o.error(&format!(
            "{input} é um arquivo que existe, e uma fonte Glyph não se parece com isso."
        ));
        o.error(&format!(
            "para compilar o arquivo:  node scripts/glyph-cli.js --file {input} --xml"
        ));
        o.exit(2);
    }

    if input.is_empty() {
        o.error("uso: node scripts/glyph-cli.js \"[crit[ctx]]\" [--xml|--ast|--diag|--hgml]");
        o.error("     node scripts/glyph-cli.js --file caminho.pgml [--xml|--ast|--diag|--hgml]");
        o.error("     node scripts/glyph-cli.js \"<glyph-package>…</glyph-package>\" --from-xml");
        o.error("     node scripts/glyph-cli.js CRIT --expand");
        o.exit(2);
    }

    // toAST with no language answers in en-EU, as the envelope's default
    let ast_opts = Opts {
        en: true,
        ..registered(ctx)
    };
    let ast_text =
        |src: &str| to_ast(src, &ast_opts, &AstOpts::default()).map(|a| stringify_indent(&a, "  "));

    if bundle {
        let dir = out_dir.clone().unwrap_or_else(|| ".".into());
        /* the front-matter of a loose Order is its configuration; an Order of a
        series keeps its positions in the EMS.json, so they move there and the
        source goes without it (EMS-003 ORD-0006, V4 and PV-3 a) */
        let written = input.clone();
        let into = coherence::home_dir(Path::new(&dir));
        let of_series = coherence::is_series(&coherence::name_of(&into));
        let (mut front, mut placed) = (None, None);
        match glyph_lex::front_matter(&written) {
            Some(Err(e)) => {
                o.error(&format!(
                    "[fix] FrontMatter — not JSON: {e}: nothing written."
                ));
                o.exit(2);
            }
            Some(Ok(f)) if of_series => {
                let held = into.join("EMS.json").is_file();
                match positions::of_front(&f.conf) {
                    Ok(p) if held => placed = Some(p),
                    Ok(_) => {
                        o.error("[fix] FrontMatter — the series has no EMS.json to keep the positions in: nothing written.");
                        o.exit(2);
                    }
                    Err(e) => {
                        o.error(&format!("[fix] FrontMatter — {e}: nothing written."));
                        o.exit(2);
                    }
                }
                input = f.rest.to_string();
            }
            Some(Ok(f)) => front = Some(f),
            None => {}
        }
        /* an Order that has not started is written over in place, and the one
        that replaces a started Order is answered whole (EM-2 c) */
        let mut in_place = None;
        let mut dir = dir;
        if let Some(old) = &over {
            match surface::over(Path::new(&dir), old, &written, yes) {
                surface::Over::Said(said) => {
                    said.out.iter().for_each(|l| o.log(l));
                    said.err.iter().for_each(|l| o.error(l));
                    o.exit(said.code);
                }
                surface::Over::InPlace(order, at) => {
                    dir = at.to_string_lossy().into_owned();
                    in_place = Some(order);
                }
            }
        }
        /* a new Order of a series is open (ST-6 a) */
        let dir = match coherence::landing(Path::new(&dir)) {
            at if at == Path::new(&dir) => dir,
            _ => join(&dir, "open"),
        };
        /* the category folder of a series or of NEM belongs to the directory
        above it, and is made by the first Order it holds (ST-1 a) */
        let home_dir = coherence::home_dir(Path::new(&dir));
        let series = coherence::is_series(&coherence::name_of(&home_dir));
        let into_category = home_dir != Path::new(&dir) && home_dir.is_dir();
        if !into_category && let Err(e) = std::fs::read_dir(&dir) {
            o.error(&format!("nao consegui ler {dir}: {e}"));
            o.exit(2);
        }
        let next = coherence::next_number(Path::new(&dir));
        let id = in_place
            .as_ref()
            .map_or_else(|| format!("ORD-{next:04}"), |o| o.id.clone());
        let compiled = to_xml(&input, &opts, false).and_then(|xml| {
            Ok((
                xml,
                to_ast(&input, &ast_opts, &AstOpts::default())?,
                to_hgml(
                    &input,
                    &BurnOpts {
                        parse: &opts,
                        keep_text: false,
                    },
                )?,
            ))
        });
        let (mut xml, ast_json, hgml) = match compiled {
            Ok(t) => t,
            Err(Thrown(e)) => {
                o.error(&format!("a fonte nao compilou: {e}"));
                o.exit(1);
            }
        };
        let ast = stringify_indent(&ast_json, "  ");
        /* a series that holds an EMS.json carries it (EMS-002 ORD-0038, the
        Rust's in ORD-0039): checked first, refused under another engine, and
        written whole beside the schema with its digest */
        let mut conf: Option<(String, String)> = None;
        let ems = home_dir.join("EMS.json");
        if series && ems.is_file() {
            let text = std::fs::read_to_string(&ems)
                .unwrap_or_default()
                .replace("\r\n", "\n");
            let text = glyph_util::js_trim(&text);
            let cfg = match glyph_json::parse(&text) {
                Ok(c) => c,
                Err(e) => {
                    o.error(&format!("EMS.json: {e}"));
                    o.exit(2);
                }
            };
            let bad = glyph_schema::validate_ems(&cfg);
            if !bad.is_empty() {
                o.error("EMS.json does not conform to ems-schema.json:");
                bad.iter().for_each(|b| o.error(&format!("  {b}")));
                o.exit(2);
            }
            let engine = cfg
                .get("engine")
                .and_then(Json::str)
                .unwrap_or("")
                .to_string();
            if engine != glyph_version::VERSION {
                o.error(&format!(
                    "EMS.json bundles with engine {engine}, and this is {}: nothing written.",
                    glyph_version::VERSION
                ));
                o.exit(2);
            }
            let of = cfg.get("id").and_then(Json::str).unwrap_or("").to_string();
            /* the positions are the picture's, and leave the bundle (PV-2 a) */
            conf = Some(configured(
                &mut xml,
                of,
                &engine,
                &positions::without(&text),
            ));
        } else if let Some(f) = &front {
            let text = f.text.replace("\r\n", "\n");
            conf = Some(configured(
                &mut xml,
                id.clone(),
                glyph_version::VERSION,
                &text,
            ));
        }
        let gaps = match parse(&input, &opts) {
            Ok(p) => p.gaps,
            Err(t) => o.thrown("TypeError", t),
        };
        let refused = gaps.iter().filter(|g| g.sev == "fix").count();
        let ms = moment();
        let emitted = match glyph_bundle::iso(ms as i64).filter(|_| ms.is_finite()) {
            Some(s) => s,
            None => o.thrown("RangeError", Thrown("Invalid time value".into())),
        };
        /* where the Order says it stands, read from its AST, refused when its
        destination does not answer the claim (EMS-002 ORD-0040, the Rust's
        alone); an Order that makes no claim bundles as before */
        let claims = coherence::claims_of(&ast_json);
        let new = coherence::Order {
            id: id.clone(),
            shown: id.clone(),
            emitted: emitted.clone(),
            engine: glyph_version::VERSION.into(),
            claims: claims.clone(),
            declares: coherence::declares_of(&xml),
            configured: coherence::configured_of(&xml),
            ..coherence::Order::default()
        };
        let mut home = coherence::home_for(Path::new(&dir));
        home.orders.retain(|o| o.id != id);
        home.orders.push(new.clone());
        let fixes: Vec<_> = coherence::findings(&home, &new)
            .into_iter()
            .filter(|f| f.sev == "fix")
            .collect();
        if !fixes.is_empty() {
            for f in &fixes {
                o.error(&format!("[fix] {} — {}", f.code, f.msg));
            }
            o.error(&format!(
                "{id}: the claim does not match {}: nothing written.",
                home.name
            ));
            if in_place.is_some() {
                o.exit(2);
            }
            let codes: Vec<(&'static str, String)> =
                fixes.iter().map(|f| (f.code, f.msg.clone())).collect();
            let said = repair::offer(
                &home,
                Path::new(&dir),
                &codes,
                &written,
                &id,
                repair_it,
                yes,
            );
            said.out.iter().for_each(|l| o.log(l));
            said.err.iter().for_each(|l| o.error(l));
            o.exit(said.code);
        }
        let s = |v: &str| Json::Str(v.to_string());
        let manifest = stringify_indent(
            &Json::Obj(
                vec![
                    ("order".into(), s(&id)),
                    ("engine".into(), s(glyph_version::VERSION)),
                    ("emitted".into(), s(&emitted)),
                    (
                        "files".into(),
                        Json::Arr(
                            ["pgml", "xml", "json", "hgml"]
                                .iter()
                                .map(|e| s(&format!("{id}.{e}")))
                                .collect(),
                        ),
                    ),
                    (
                        "source".into(),
                        file.as_deref()
                            .filter(|f| !f.is_empty())
                            .map_or(Json::Null, s),
                    ),
                ]
                .into_iter()
                .chain((!claims.is_empty()).then(|| {
                    (
                        "relates".to_string(),
                        Json::Arr(
                            claims
                                .iter()
                                .map(|c| {
                                    Json::Obj(vec![
                                        ("order".into(), s(&c.order)),
                                        ("kind".into(), s(&c.kind)),
                                        ("reason".into(), s(&c.reason)),
                                    ])
                                })
                                .collect(),
                        ),
                    )
                }))
                .chain(conf.as_ref().map(|(of, digest)| {
                    (
                        "configuration".to_string(),
                        Json::Obj(vec![("of".into(), s(of)), ("digest".into(), s(digest))]),
                    )
                }))
                .chain([(
                    "diagnostics".into(),
                    Json::Obj(vec![
                        ("fix".into(), Json::Num(refused as f64)),
                        ("total".into(), Json::Num(gaps.len() as f64)),
                    ]),
                )])
                .collect(),
            ),
            "  ",
        ) + "\n";
        let five: Vec<(String, &str)> = vec![
            (format!("{id}.pgml"), input.as_str()),
            (format!("{id}.xml"), xml.as_str()),
            (format!("{id}.json"), ast.as_str()),
            (format!("{id}.hgml"), hgml.as_str()),
            (format!("{id}.manifest.json"), manifest.as_str()),
        ];
        if into_category && let Err(e) = std::fs::create_dir_all(&dir) {
            o.error(&format!("nao consegui escrever {dir}: {e}"));
            o.exit(2);
        }
        if series {
            // written beside and then renamed: a half-written ORD-####/ would
            // count as emitted, and a name with a dot in front does not
            let dest = join(&dir, &id);
            let part = join(&dir, &format!(".{id}.{}", std::process::id()));
            let mut bytes = 0;
            let wrote = std::fs::create_dir(&part).and_then(|_| {
                for (name, text) in &five {
                    std::fs::write(Path::new(&part).join(name), text)?;
                    bytes += text.len();
                }
                /* the Order written over stands aside until the new one is in */
                let aside = join(&dir, &format!(".{id}.{}.old", std::process::id()));
                let had = in_place.is_some() && Path::new(&dest).is_dir();
                if had {
                    std::fs::rename(&dest, &aside)?;
                }
                std::fs::rename(&part, &dest).inspect_err(|_| {
                    let _ = std::fs::rename(&aside, &dest);
                })?;
                if had {
                    std::fs::remove_dir_all(&aside)?;
                }
                Ok(())
            });
            if let Err(e) = wrote {
                let _ = std::fs::remove_dir_all(&part);
                o.error(&format!("nao consegui escrever {dest}: {e}"));
                o.exit(2);
            }
            o.log(&format!(
                "{dest}{}  ({bytes} bytes, 5 arquivos)",
                std::path::MAIN_SEPARATOR
            ));
        }
        // outside a series the zip is the bundle; in one, it comes beside the
        // folder only with --zip (EMS-002 ORD-0009)
        let beside = in_place.is_some() && Path::new(&join(&dir, &format!("{id}.zip"))).is_file();
        if !series || zip || beside {
            let entries: Vec<(&str, &[u8])> = five
                .iter()
                .map(|(n, t)| (n.as_str(), t.as_bytes()))
                .collect();
            let packed = glyph_bundle::zip_store(&entries, ms as i64);
            let dest = join(&dir, &format!("{id}.zip"));
            if let Err(e) = std::fs::write(&dest, &packed) {
                o.thrown("Error", Thrown(e.to_string()));
            }
            /* a loose Order laid out as its five files is one zip from here on */
            for f in in_place.iter().flat_map(|had| &had.files) {
                if !series && f != Path::new(&dest) {
                    let _ = std::fs::remove_file(f);
                }
            }
            o.log(&format!("{dest}  ({} bytes, 5 arquivos)", packed.len()));
        }
        if let Some(p) = placed.filter(|p| p.obj().is_some_and(|kv| !kv.is_empty()))
            && let Err(e) = positions::store(&into, &id, |_| p)
        {
            o.error(&format!("the positions of {id} are not stored: {e}"));
            o.exit(1);
        }
        // a refusal does not stop the emission, but the author has to know
        if refused > 0 {
            o.error(&format!(
                "{refused} diagnostico(s) `fix` nesta Ordem. Rode --diag para ver."
            ));
        }
        o.exit(0);
    }

    match mode {
        "hgml" => match to_hgml(
            &input,
            &BurnOpts {
                parse: &opts,
                keep_text: false,
            },
        ) {
            Ok(h) => o.log(&h),
            Err(t) => o.thrown("TypeError", t),
        },
        "from-xml" => match glyph_inverse::from_xml(&input) {
            Ok(back) => {
                o.log(&back.src);
                for d in &back.diag {
                    // the messages carry markup for the panel; the terminal wants them bare
                    let msg = strip_tags(&d.msg)
                        .replace("&lt;", "<")
                        .replace("&gt;", ">")
                        .replace("&amp;", "&");
                    o.error(&format!("[{}] {} — {msg}", d.sev, d.code));
                }
            }
            Err(t) => o.thrown("RangeError", t),
        },
        "expand" => {
            // --expand takes a command's name, not Glyph source
            let nm = input.replace(['[', ']', '\''], "").trim().to_uppercase();
            let Some(sp) = species_of(&nm, ctx) else {
                o.error(&format!(
                    "{nm}: fora da tabela de composição (ou store não carregado)."
                ));
                o.exit(2);
            };
            let depth = depth_of(&nm, ctx).map_or("undefined".to_string(), number);
            o.log(&format!("{nm}  [{sp}]  nível {depth}"));
            if sp == "composite" {
                let formula = formula_of(&nm, ctx)
                    .and_then(|f| f.str())
                    .unwrap_or("undefined");
                o.log(&format!("  fórmula: {formula}"));
                let at = atoms_of(&nm, ctx).unwrap_or_default();
                o.log(&format!("  {} hieróglifos: {}", at.len(), at.join(" ")));
            } else {
                o.log("  hieróglifo — não decompõe.");
            }
        }
        "ast" => match ast_text(&input) {
            Ok(a) => o.log(&a),
            Err(t) => o.thrown("TypeError", t),
        },
        "diag" => match parse(&input, &opts) {
            Ok(p) => {
                if p.gaps.is_empty() {
                    o.log("sem diagnósticos.");
                }
                for g in &p.gaps {
                    o.log(&format!("[{}] {} — {}", g.sev, g.code, g.plain));
                }
            }
            Err(t) => o.thrown("TypeError", t),
        },
        _ => match to_xml(&input, &opts, false) {
            Ok(x) => o.log(&x),
            Err(t) => o.thrown("TypeError", t),
        },
    }
    o.exit(0)
}

/// `.replace(/<[^>]+>/g, "")`
fn strip_tags(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut rest = s;
    while let Some(i) = rest.find('<') {
        out.push_str(&rest[..i]);
        match rest[i + 1..].find('>') {
            Some(j) if j > 0 => rest = &rest[i + j + 2..],
            _ => {
                out.push('<');
                rest = &rest[i + 1..];
            }
        }
    }
    out.push_str(rest);
    out
}
