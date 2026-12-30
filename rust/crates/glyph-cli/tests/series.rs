//! EMS-004 ORD-0004, F4: the series on the served origin. Each route against
//! the command line over the series of this repository — a copy of
//! `.guidelines/.orders`, so nothing of the repository is written — the same
//! bytes; and a path outside the opened folder refused by name.

use glyph_json::{Json, parse};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};

const EPOCH: &str = "1765000000";

fn repo() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../..")
}

fn copy_tree(from: &Path, to: &Path) {
    std::fs::create_dir_all(to).expect("a folder of the copy");
    for e in std::fs::read_dir(from).expect("the folder reads").flatten() {
        let (f, t) = (e.path(), to.join(e.file_name()));
        if e.file_type().expect("a type").is_dir() {
            copy_tree(&f, &t);
        } else {
            std::fs::copy(&f, &t).expect("a file of the copy");
        }
    }
}

/// The series of this repository, copied fresh to one place.
fn orders(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("glyph-series-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&d);
    copy_tree(&repo().join(".guidelines/.orders"), &d);
    d
}

/// The same copy with `EMS-004` as it stood with one Order, so the next it
/// numbers is `ORD-0002` whatever the series holds today.
fn orders_with_one(name: &str) -> PathBuf {
    let d = orders(name);
    let series = d.join("EMS-004");
    for category in ["", "on-hold", "open", "queued", "rework"] {
        for e in std::fs::read_dir(series.join(category))
            .into_iter()
            .flatten()
        {
            let e = e.expect("an entry");
            let name = e.file_name().to_string_lossy().into_owned();
            if name.starts_with("ORD-") && name != "ORD-0001" {
                std::fs::remove_dir_all(e.path()).expect("the Order leaves the copy");
            }
        }
    }
    assert!(series.join("ORD-0001").is_dir());
    d
}

/// Every file under a folder, with its bytes, by its path under it.
fn tree(root: &Path) -> Vec<(String, Vec<u8>)> {
    fn walk(root: &Path, at: &Path, out: &mut Vec<(String, Vec<u8>)>) {
        let mut es: Vec<_> = std::fs::read_dir(at).expect("reads").flatten().collect();
        es.sort_by_key(|e| e.file_name());
        for e in es {
            let p = e.path();
            if p.is_dir() {
                walk(root, &p, out);
            } else {
                let rel = p.strip_prefix(root).expect("under").display().to_string();
                out.push((rel, std::fs::read(&p).expect("a file")));
            }
        }
    }
    let mut out = Vec::new();
    walk(root, root, &mut out);
    out
}

fn glyph(scratch: &Path) -> Command {
    let mut c = Command::new(env!("CARGO_BIN_EXE_glyph"));
    c.env("APPDATA", scratch.join("Roaming"))
        .env("LOCALAPPDATA", scratch.join("Local"))
        .env("SOURCE_DATE_EPOCH", EPOCH);
    c
}

struct Server {
    child: Child,
    port: u16,
}

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn serve(scratch: &Path, folder: Option<&Path>) -> Server {
    let mut c = glyph(scratch);
    c.args(["--serve", "--port", "0", "--no-open"]);
    if let Some(f) = folder {
        c.arg("--orders").arg(f);
    }
    let mut child = c
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit())
        .spawn()
        .expect("the app runs");
    let mut line = String::new();
    BufReader::new(child.stdout.take().expect("stdout"))
        .read_line(&mut line)
        .expect("the first line");
    let port = line
        .split("127.0.0.1:")
        .nth(1)
        .and_then(|r| r.split('/').next())
        .and_then(|p| p.parse().ok())
        .unwrap_or_else(|| panic!("no port in {line:?}"));
    Server { child, port }
}

/// One request, with the headers given; the status line and the body.
fn http(port: u16, method: &str, path: &str, headers: &[&str], body: &str) -> (String, String) {
    let mut s = TcpStream::connect(("127.0.0.1", port)).expect("the app listens");
    let mut req = format!("{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n");
    for h in headers {
        req.push_str(h);
        req.push_str("\r\n");
    }
    req.push_str(&format!(
        "Content-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    ));
    s.write_all(req.as_bytes()).expect("the request");
    let mut r = BufReader::new(s);
    let mut status = String::new();
    r.read_line(&mut status).expect("the status");
    let mut len = 0;
    loop {
        let mut h = String::new();
        r.read_line(&mut h).expect("a header");
        if h.trim_end().is_empty() {
            break;
        }
        if let Some(v) = h.to_ascii_lowercase().strip_prefix("content-length:") {
            len = v.trim().parse().unwrap_or(0);
        }
    }
    let mut bytes = vec![0; len];
    r.read_exact(&mut bytes).expect("the body");
    (
        status.trim_end().to_string(),
        String::from_utf8(bytes).expect("utf-8"),
    )
}

fn get(port: u16, path: &str) -> (String, Json) {
    let (st, body) = http(port, "GET", path, &[], "");
    (
        st,
        parse(&body).unwrap_or_else(|e| panic!("{path}: {e}: {body}")),
    )
}

fn post(port: u16, what: &str, q: &str) -> Json {
    let (st, body) = http(
        port,
        "POST",
        &format!("/orders/{what}"),
        &["Content-Type: application/json"],
        q,
    );
    assert_eq!(st, "HTTP/1.1 200 OK", "{what}: {body}");
    parse(&body).expect("a JSON answer")
}

/// What the command line answers: its code, its standard output and error.
fn cli(scratch: &Path, args: &[&str]) -> Json {
    let out = glyph(scratch).args(args).output().expect("the CLI runs");
    Json::Obj(vec![
        (
            "code".into(),
            Json::Num(out.status.code().unwrap_or(-1) as f64),
        ),
        (
            "out".into(),
            Json::Str(String::from_utf8_lossy(&out.stdout).into_owned()),
        ),
        (
            "err".into(),
            Json::Str(String::from_utf8_lossy(&out.stderr).into_owned()),
        ),
    ])
}

fn text(p: &Path) -> Json {
    Json::Str(std::fs::read_to_string(p).expect("a text file"))
}

#[test]
fn the_reads_answer_the_folder_as_it_is_on_disk() {
    let scratch = orders("reads-home");
    let folder = orders("reads");
    /* one Order in a category folder, whatever the register holds today */
    let series = folder.join("EMS-003");
    std::fs::create_dir_all(series.join("queued")).expect("the category");
    std::fs::rename(series.join("ORD-0006"), series.join("queued/ORD-0006")).expect("queued");
    let app = serve(&scratch, Some(&folder));

    let (st, all) = get(app.port, "/orders");
    assert_eq!(st, "HTTP/1.1 200 OK");
    let ids: Vec<&str> = all
        .get("series")
        .and_then(Json::arr)
        .expect("series")
        .iter()
        .map(|s| s.get("id").and_then(Json::str).expect("an id"))
        .collect();
    assert_eq!(ids, ["EMS-001", "EMS-002", "EMS-003", "EMS-004"]);
    let explorer = &all.get("series").and_then(Json::arr).expect("series")[3];
    assert_eq!(
        explorer.get("title").and_then(Json::str),
        Some("the Explorer")
    );
    let loose: Vec<&str> = all
        .get("loose")
        .and_then(Json::arr)
        .expect("loose")
        .iter()
        .filter_map(Json::str)
        .collect();
    assert_eq!(loose, ["ORD-2026-08-30-01"]);

    let (_, s4) = get(app.port, "/orders/EMS-004");
    let dir = folder.join("EMS-004");
    assert_eq!(s4.get("ems"), Some(&text(&dir.join("EMS.json"))));
    assert_eq!(s4.get("register"), Some(&text(&dir.join("README.md"))));
    assert_eq!(s4.get("spec"), Some(&text(&dir.join("EMS-004.pgml"))));
    let mut held: Vec<String> = s4
        .get("orders")
        .and_then(Json::arr)
        .expect("orders")
        .iter()
        .filter_map(Json::str)
        .map(String::from)
        .collect();
    held.sort();
    /* the closed Orders at the top of the series, the rest in the folder of
    their category, read here off the disk */
    let mut on_disk = Vec::new();
    for category in ["", "on-hold/", "open/", "queued/", "rework/"] {
        for e in std::fs::read_dir(dir.join(category)).into_iter().flatten() {
            let name = e.expect("an entry").file_name();
            let name = name.to_string_lossy();
            if name.starts_with("ORD-") {
                on_disk.push(format!("{category}{name}"));
            }
        }
    }
    on_disk.sort();
    assert!(on_disk.iter().any(|o| o == "ORD-0001"), "{on_disk:?}");
    assert_eq!(held, on_disk);

    /* the category of a series, and the Orders of a category folder by their path */
    let states: Vec<Option<&str>> = all
        .get("series")
        .and_then(Json::arr)
        .expect("series")
        .iter()
        .map(|s| s.get("state").and_then(Json::str))
        .collect();
    assert_eq!(
        states,
        [Some("closed"), Some("open"), Some("open"), Some("open")]
    );
    let (_, s3) = get(app.port, "/orders/EMS-003");
    assert_eq!(s3.get("state").and_then(Json::str), Some("open"));
    let last = s3
        .get("orders")
        .and_then(Json::arr)
        .and_then(<[Json]>::last);
    assert_eq!(last.and_then(Json::str), Some("queued/ORD-0006"));
    let (st, _) = get(app.port, "/orders/EMS-003/queued/ORD-0006");
    assert_eq!(st, "HTTP/1.1 200 OK");

    /* EMS-003 ORD-0006: every Order of the series, by the name its source
    declares, with every edge its manifest declares */
    for series in ["EMS-001", "EMS-002", "EMS-003", "EMS-004"] {
        let (_, said) = get(app.port, &format!("/orders/{series}"));
        let held = said.get("held").and_then(Json::arr).expect("held");
        let paths: Vec<_> = held.iter().map(|h| h.get("path").cloned()).collect();
        let orders = said.get("orders").and_then(Json::arr).expect("orders");
        assert_eq!(paths, orders.iter().cloned().map(Some).collect::<Vec<_>>());
        for h in held {
            let path = h.get("path").and_then(Json::str).expect("a path");
            let id = path.rsplit('/').next().expect("an id");
            let at = folder.join(series).join(path);
            let read = |kind: &str| {
                std::fs::read_to_string(at.join(format!("{id}.{kind}"))).expect("the bundle reads")
            };
            let name = h.get("name").and_then(Json::str).expect("a name");
            assert!(read("pgml").contains(&format!("[block'{name}'")), "{path}");
            let manifest = parse(&read("manifest.json")).expect("a manifest");
            let none = Json::Arr(Vec::new());
            assert_eq!(
                h.get("relates"),
                Some(manifest.get("relates").unwrap_or(&none)),
                "{path}"
            );
        }
    }

    let (_, o1) = get(app.port, "/orders/EMS-004/ORD-0001");
    let files = o1.get("files").expect("files");
    let on_disk = tree(&dir.join("ORD-0001"));
    assert!(!on_disk.is_empty());
    for (name, bytes) in &on_disk {
        assert_eq!(
            files.get(name).and_then(Json::str).map(str::as_bytes),
            Some(bytes.as_slice()),
            "{name}"
        );
    }

    let (_, lo) = get(app.port, "/orders/ORD-2026-08-30-01");
    let names: Vec<String> = match lo.get("files") {
        Some(Json::Obj(kv)) => kv.iter().map(|(k, _)| k.clone()).collect(),
        _ => panic!("no files: {lo:?}"),
    };
    assert_eq!(
        names,
        [
            "ORD-2026-08-30-01.dispatch.json",
            "ORD-2026-08-30-01.hgml",
            "ORD-2026-08-30-01.pgml",
            "ORD-2026-08-30-01.xml"
        ]
    );
    drop(app);
    let _ = std::fs::remove_dir_all(&folder);
    let _ = std::fs::remove_dir_all(&scratch);
}

/// A run through the route and through the command line, each over a fresh
/// copy at the same place: the same answer, and the same folder after it.
fn both(name: &str, what: &str, q: &str, args: impl Fn(&str) -> Vec<String>) -> (Json, usize) {
    let scratch =
        std::env::temp_dir().join(format!("glyph-series-{name}-home-{}", std::process::id()));
    let folder = orders_with_one(name);
    let spelled = folder.display().to_string();
    let app = serve(&scratch, Some(&folder));
    let routed = post(app.port, what, q);
    drop(app);
    let after_route = tree(&folder);

    let folder = orders_with_one(name);
    let before = tree(&folder).len();
    let a = args(&spelled);
    let direct = cli(&scratch, &a.iter().map(String::as_str).collect::<Vec<_>>());
    let after_cli = tree(&folder);
    assert_eq!(routed, direct, "{what}: the route and the command line");
    assert!(
        after_route == after_cli,
        "{what}: the route wrote another folder than the command line"
    );
    let written = after_cli.len() - before;
    let _ = std::fs::remove_dir_all(&folder);
    let _ = std::fs::remove_dir_all(&scratch);
    (routed, written)
}

#[test]
fn check_answers_what_the_command_line_answers() {
    let (said, _) = both("check", "check", "{}", |f| vec!["--check".into(), f.into()]);
    assert!(
        said.get("out")
            .and_then(Json::str)
            .is_some_and(|o| o.contains("glyph --check"))
    );
}

#[test]
fn repair_answers_what_the_command_line_answers() {
    both("repair", "repair", "{}", |f| {
        vec!["--repair".into(), f.into()]
    });
}

#[test]
fn bundle_answers_what_the_command_line_answers() {
    /* the draft that numbers as the next Order is written; the one that would
    take its number is refused by its pattern, and writes nothing */
    for (draft, code, files) in [("ORD-0002", 0.0, 5), ("ORD-0003", 2.0, 0)] {
        let src = std::fs::read_to_string(
            repo().join(format!(".guidelines/.orders/EMS-004/drafts/{draft}.pgml")),
        )
        .expect("the draft");
        let q = glyph_json::stringify(&Json::Obj(vec![
            ("src".into(), Json::Str(src.clone())),
            ("into".into(), Json::Str("EMS-004".into())),
        ]));
        let (said, written) = both(&format!("bundle-{draft}"), "bundle", &q, |f| {
            vec![
                "--bundle".into(),
                "--out".into(),
                format!("{f}/EMS-004"),
                src.clone(),
            ]
        });
        assert_eq!(
            said.get("code").and_then(Json::num),
            Some(code),
            "{draft}: {said:?}"
        );
        assert_eq!(written, files, "{draft}: {said:?}");
    }
}

/// EMS-004 ORD-0005: what the surface lists besides the series — the loose
/// Orders of `NEM/`, and the queue `--repair` wrote, each folder's as it is on
/// disk — and a misplaced Order moved from there by the route.
#[test]
fn the_list_carries_nem_and_the_repair_queue() {
    let scratch = orders("queue-home");
    let folder = orders_with_one("queue");
    let spelled = folder.display().to_string();
    let draft = std::fs::read_to_string(folder.join("EMS-004/drafts/ORD-0002.pgml")).expect("it");
    /* a loose Order, by the repair a refused bundle offers, and an Order of
    EMS-004 dropped in NEM/ */
    let loose = "[block'ORD-0002-loose'[ref'nem'][tgt'a loose thing']]";
    let into = format!("{spelled}/EMS-004");
    for args in [
        vec!["--bundle", "--repair", "--yes", "--out", &into, loose],
        vec!["--bundle", "--out", &into, &draft],
    ] {
        /* a moment the check holds: it reads the Orders before 2026-11-22 as
        emitted */
        let out = glyph(&scratch)
            .env("SOURCE_DATE_EPOCH", "1797000000")
            .args(&args)
            .output()
            .expect("the CLI runs");
        assert!(out.status.success(), "{out:?}");
    }
    std::fs::rename(
        folder.join("EMS-004/open/ORD-0002"),
        folder.join("NEM/ORD-0002"),
    )
    .expect("the stray");

    let app = serve(&scratch, Some(&folder));
    let nem = |j: &Json| -> Vec<String> {
        j.get("nem")
            .and_then(Json::arr)
            .expect("nem")
            .iter()
            .filter_map(Json::str)
            .map(str::to_string)
            .collect()
    };
    let (_, before) = get(app.port, "/orders");
    assert_eq!(nem(&before), ["ORD-0001", "ORD-0002"]);
    assert_eq!(before.get("repair"), Some(&Json::Arr(Vec::new())));

    /* a loose Order is bundled as a zip, and reads as the files it holds */
    let (_, zipped) = get(app.port, "/orders/NEM/ORD-0001");
    let held = zipped.get("files").expect("files");
    let pgml = held.get("ORD-0001.pgml").and_then(Json::str);
    assert!(pgml.is_some_and(|t| t.contains("[ref'nem']")), "{zipped:?}");
    assert_eq!(held.get("ORD-0001.zip"), None);

    post(app.port, "repair", "{}");
    let (_, listed) = get(app.port, "/orders");
    let queue = listed.get("repair").and_then(Json::arr).expect("repair");
    assert_eq!(queue.len(), 1, "{queue:?}");
    assert_eq!(queue[0].get("at").and_then(Json::str), Some("NEM"));
    let on_disk = std::fs::read_to_string(folder.join("NEM/REPAIR.json")).expect("the queue");
    assert_eq!(
        queue[0].get("orders"),
        parse(&on_disk).expect("JSON").get("orders")
    );
    let path = queue[0]
        .get("orders")
        .and_then(Json::arr)
        .and_then(|o| o[0].get("path"))
        .and_then(Json::str)
        .expect("a path");

    let q = |yes: bool| format!(r#"{{"apply":"{path}","to":"EMS-004","yes":{yes}}}"#);
    let dry = post(app.port, "repair", &q(false));
    assert_eq!(dry.get("code").and_then(Json::num), Some(0.0), "{dry:?}");
    assert!(
        !folder.join("EMS-004/open/ORD-0002").exists(),
        "a dry run wrote"
    );
    let moved = post(app.port, "repair", &q(true));
    assert_eq!(
        moved.get("code").and_then(Json::num),
        Some(0.0),
        "{moved:?}"
    );
    assert!(folder.join("EMS-004/open/ORD-0002").is_dir() && !folder.join("NEM/ORD-0002").exists());
    let (_, after) = get(app.port, "/orders");
    assert_eq!(after.get("repair"), Some(&Json::Arr(Vec::new())));
    drop(app);
    let _ = std::fs::remove_dir_all(&folder);
    let _ = std::fs::remove_dir_all(&scratch);
}

#[test]
fn a_path_outside_the_opened_folder_is_refused_by_name() {
    let scratch = orders("outside-home");
    let folder = orders("outside");
    let app = serve(&scratch, Some(&folder));
    let refused = |st: &str, body: &str| {
        assert_eq!(st, "HTTP/1.1 403 Forbidden", "{body}");
        assert!(body.contains("OutsideFolder"), "{body}");
    };
    for path in [
        "/orders/..",
        "/orders/../.orders",
        "/orders/EMS-004/../../x",
        "/orders//etc",
    ] {
        let (st, body) = http(app.port, "GET", path, &[], "");
        refused(&st, &body);
    }
    for q in [
        r#"{"src":"[nt'a']","into":"../"}"#,
        r#"{"src":"[nt'a']","into":"/tmp"}"#,
    ] {
        let (st, body) = http(
            app.port,
            "POST",
            "/orders/bundle",
            &["Content-Type: application/json"],
            q,
        );
        refused(&st, &body);
    }
    let (st, body) = http(
        app.port,
        "POST",
        "/orders/repair",
        &["Content-Type: application/json"],
        r#"{"to":"../elsewhere"}"#,
    );
    refused(&st, &body);
    /* nothing was written by a refused request */
    assert!(!folder.join("../elsewhere").exists());
    let before = tree(&folder);

    /* a page of another site, and a run that is not JSON, are refused too */
    let (st, body) = http(
        app.port,
        "POST",
        "/orders/check",
        &[
            "Content-Type: application/json",
            "Origin: http://example.com",
        ],
        "{}",
    );
    assert!(
        st.contains("403") && body.contains("ForeignOrigin"),
        "{body}"
    );
    let (st, body) = http(
        app.port,
        "POST",
        "/orders/bundle",
        &["Content-Type: text/plain"],
        r#"{"src":"[nt'a']"}"#,
    );
    assert!(st.contains("400") && body.contains("NotJson"), "{body}");
    assert!(before == tree(&folder), "a refused request wrote");
    drop(app);

    let bare = serve(&scratch, None);
    let (st, body) = http(bare.port, "GET", "/orders", &[], "");
    assert!(st.contains("409") && body.contains("NoFolder"), "{body}");
    drop(bare);
    let _ = std::fs::remove_dir_all(&folder);
    let _ = std::fs::remove_dir_all(&scratch);
}

/// EMS-004 ORD-0005, the answers of 2026-12-26: the folder the page names is
/// opened and kept (EM-3 a), a series started there (EM-1 a), a draft written
/// under `drafts/` and nowhere else (EM-4 b), and an Order saved (EM-2 c).
#[test]
fn the_page_opens_a_folder_starts_a_series_and_saves_a_draft_and_an_order() {
    let at = std::env::temp_dir().join(format!("glyph-series-page-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&at);
    let (scratch, folder) = (at.join("home"), at.join("orders"));
    std::fs::create_dir_all(&folder).expect("the folder");
    let ask = |port: u16, what: &str, q: Vec<(&str, Json)>| {
        let q = Json::Obj(q.into_iter().map(|(k, v)| (k.to_string(), v)).collect());
        let (st, body) = http(
            port,
            "POST",
            &format!("/orders/{what}"),
            &["Content-Type: application/json"],
            &glyph_json::stringify(&q),
        );
        (st, parse(&body).expect("a JSON answer"))
    };
    let t = |v: &str| Json::Str(v.to_string());
    let thrown = |j: &Json| {
        j.get("thrown")
            .and_then(Json::str)
            .unwrap_or("")
            .to_string()
    };

    let app = serve(&scratch, None);
    for bad in ["", "orders", &at.join("gone").display().to_string()] {
        let (st, said) = ask(app.port, "folder", vec![("path", t(bad))]);
        assert!(
            st.contains("400") && thrown(&said).starts_with("FolderPath"),
            "{said:?}"
        );
    }
    let spelled = folder.display().to_string();
    let (st, _) = ask(app.port, "folder", vec![("path", t(&spelled))]);
    assert_eq!(st, "HTTP/1.1 200 OK");
    let (_, started) = ask(app.port, "series", vec![("title", t("the first"))]);
    assert_eq!(
        started.get("code").and_then(Json::num),
        Some(0.0),
        "{started:?}"
    );
    drop(app);

    /* the next launch opens the folder kept, and --orders still wins over it */
    let app = serve(&scratch, None);
    let (_, all) = get(app.port, "/orders");
    assert_eq!(all.get("folder"), Some(&t(&spelled)));
    let title = all.get("series").and_then(Json::arr).expect("series")[0].get("title");
    assert_eq!(title, Some(&t("the first")));

    let draft = |name: &str, src: &str, over: bool| {
        ask(
            app.port,
            "draft",
            vec![
                ("into", t("EMS-001")),
                ("name", t(name)),
                ("src", t(src)),
                ("over", Json::Bool(over)),
            ],
        )
    };
    let (st, _) = draft("ORD-0001", "[nt'a']", false);
    assert_eq!(st, "HTTP/1.1 200 OK");
    let (st, said) = draft("ORD-0001", "[nt'b']", false);
    assert!(
        st.contains("409") && thrown(&said).starts_with("DraftExists"),
        "{said:?}"
    );
    assert_eq!(draft("ORD-0001", "[nt'b']", true).0, "HTTP/1.1 200 OK");
    for name in ["", "../EMS", "a/b", "a.b", "..\\x"] {
        let (st, said) = draft(name, "x", true);
        assert!(
            st.contains("400") && thrown(&said).starts_with("DraftName"),
            "{name}: {said:?}"
        );
    }
    for into in ["", "NEM", "EMS-009"] {
        let (st, said) = ask(
            app.port,
            "draft",
            vec![("into", t(into)), ("name", t("a")), ("src", t("x"))],
        );
        assert!(
            st.contains("400") && thrown(&said).starts_with("DraftInto"),
            "{into}: {said:?}"
        );
    }
    let (_, s1) = get(app.port, "/orders/EMS-001");
    assert_eq!(s1.get("drafts"), Some(&Json::Arr(vec![t("ORD-0001")])));
    let (_, one) = get(app.port, "/orders/EMS-001/drafts/ORD-0001");
    let text = one.get("files").and_then(|f| f.get("ORD-0001.pgml"));
    assert_eq!(text, Some(&t("[nt'b']")));

    /* the Order is saved by the route as by the command line, dry first */
    let run = |src: &str, more: Vec<(&str, Json)>| {
        let mut q = vec![("src", t(src)), ("into", t("EMS-001"))];
        q.extend(more);
        ask(app.port, "bundle", q).1
    };
    run("[block'ORD-0001-a' [ref'EMS']]", vec![]);
    let edited = "[block'ORD-0001-a' [ref'EMS'] [tgt'x']]";
    let dry = run(edited, vec![("over", t("ORD-0001"))]);
    assert_eq!(dry.get("code").and_then(Json::num), Some(0.0), "{dry:?}");
    assert!(
        !folder.join("EMS-001/open/ORD-0002").exists(),
        "a dry run wrote"
    );
    run(
        edited,
        vec![("over", t("ORD-0001")), ("yes", Json::Bool(true))],
    );
    assert!(folder.join("EMS-001/open/ORD-0002").is_dir());
    drop(app);
    let _ = std::fs::remove_dir_all(&at);
}

/// A `drafts/` that is a link out of the folder takes no draft.
#[cfg(unix)]
#[test]
fn a_draft_never_follows_a_link_out_of_the_folder() {
    let at = std::env::temp_dir().join(format!("glyph-series-link-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&at);
    let (folder, away) = (at.join("orders"), at.join("away"));
    std::fs::create_dir_all(folder.join("EMS-001")).expect("the series");
    std::fs::create_dir_all(&away).expect("elsewhere");
    std::os::unix::fs::symlink(&away, folder.join("EMS-001/drafts")).expect("a link");
    let app = serve(&at.join("home"), Some(&folder));
    let (st, body) = http(
        app.port,
        "POST",
        "/orders/draft",
        &["Content-Type: application/json"],
        r#"{"into":"EMS-001","name":"a","src":"x"}"#,
    );
    assert!(
        st.contains("403") && body.contains("OutsideFolder"),
        "{body}"
    );
    assert_eq!(std::fs::read_dir(&away).expect("elsewhere").count(), 0);
    drop(app);
    let _ = std::fs::remove_dir_all(&at);
}

/// EMS-003 ORD-0006, V4: a node of an Order of a series is placed in the
/// `EMS.json` of the series and in nothing else of it, and given back.
#[test]
fn a_node_is_placed_in_the_ems_json_of_its_series() {
    let dir = std::env::temp_dir().join(format!("glyph-place-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    let folder = dir.join("orders");
    std::fs::create_dir_all(&folder).expect("the folder");
    let app = serve(&dir, Some(&folder));
    post(app.port, "series", r#"{"title":"a"}"#);
    post(
        app.port,
        "bundle",
        r#"{"src":"[block'ORD-0001-a' [ref'EMS'] [nt'a']]","into":"EMS-001"}"#,
    );
    let ems = folder.join("EMS-001/EMS.json");
    let bare = std::fs::read_to_string(&ems).expect("it");
    let q =
        |more: &str| format!(r#"{{"series":"EMS-001","order":"ORD-0001","node":"nt'a'"{more}}}"#);
    let said = post(app.port, "positions", &q(r#","x":80.4,"y":40"#));
    let want = parse(r#"{"positions":{"nt'a'":{"x":80,"y":40}}}"#).expect("JSON");
    assert_eq!(said, want);
    let cfg = parse(&std::fs::read_to_string(&ems).expect("it")).expect("JSON");
    assert_eq!(
        cfg.get("positions").and_then(|p| p.get("ORD-0001")),
        want.get("positions")
    );
    post(app.port, "positions", &q(""));
    assert_eq!(std::fs::read_to_string(&ems).expect("it"), bare);
    for (bad, code) in [
        (q(r#","x":80"#), "PositionPlace"),
        (q(r#","x":-1,"y":0"#), "PositionPlace"),
        (q("").replace("ORD-0001", "ORD-0009"), "PositionOrder"),
        (q("").replace("EMS-001", "../EMS-001"), "PositionSeries"),
        (q("").replace("nt'a'", ""), "PositionNode"),
    ] {
        let (st, body) = http(
            app.port,
            "POST",
            "/orders/positions",
            &["Content-Type: application/json"],
            &bad,
        );
        assert!(!st.contains("200") && body.contains(code), "{bad}: {body}");
    }
    assert_eq!(std::fs::read_to_string(&ems).expect("it"), bare);
}
