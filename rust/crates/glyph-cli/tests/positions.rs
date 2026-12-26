//! EMS-003 ORD-0006, the answers of 2026-12-26 (INTAKE-2D-VIEW.md §7): where the
//! positions of a picture live, and what a bundle carries of them.

#[path = "../../../testkit/oracle.rs"]
mod oracle;

use glyph_json::Json;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

const FRONT: &str =
    "---\n{\"positions\": {\"nt'a'\": {\"x\": 80, \"y\": 40}}, \"note\": \"a & b\"}\n---\n";
const PLACED: &str = "---\n{\"positions\": {\"nt'a'\": {\"x\": 80, \"y\": 40}}}\n---\n";

fn scratch(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("glyph-positions-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("the scratch folder");
    dir
}

fn glyph(dir: &Path, args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_glyph"))
        .args(args)
        .current_dir(dir)
        .stdin(Stdio::null())
        .env("SOURCE_DATE_EPOCH", "1797000000")
        .output()
        .expect("glyph runs")
}

fn done(dir: &Path, args: &[&str]) -> String {
    let run = glyph(dir, args);
    let err = String::from_utf8_lossy(&run.stderr).into_owned();
    assert_eq!(run.status.code(), Some(0), "{args:?}: {err}");
    String::from_utf8_lossy(&run.stdout).into_owned()
}

fn read(dir: &Path, path: &str) -> String {
    fs::read_to_string(dir.join(path)).unwrap_or_else(|e| panic!("{path}: {e}"))
}

#[test]
fn the_front_matter_is_no_source() {
    let dir = scratch("read");
    let (bare, with) = ("[nt'a'][rev]", format!("{FRONT}[nt'a'][rev]"));
    for mode in ["--xml", "--hgml"] {
        assert_eq!(
            done(&dir, &[&with, mode]),
            done(&dir, &[bare, mode]),
            "{mode}"
        );
    }
    /* what a `---` block says that is no object stays the prose it was */
    assert!(done(&dir, &["---\nprose\n---\n[nt'a']", "--xml"]).contains("<off>"));
    let run = glyph(&dir, &["--bundle", "---\n{\"positions\": }\n---\n[nt'a']"]);
    assert_eq!(run.status.code(), Some(2));
    assert!(String::from_utf8_lossy(&run.stderr).contains("FrontMatter"));
}

#[test]
fn a_loose_order_carries_its_front_matter() {
    let dir = scratch("loose");
    let src = format!("{FRONT}[nt'a']");
    done(&dir, &["--bundle", "--out", ".", &src]);
    let zip = fs::read(dir.join("ORD-0001.zip")).expect("the bundle");
    let held = glyph_bundle::zip_entries(&zip).expect("a zip");
    let file = |ext: &str| {
        let (_, b) = held.iter().find(|(n, _)| n.ends_with(ext)).expect(ext);
        String::from_utf8_lossy(b).into_owned()
    };
    assert_eq!(file(".pgml"), src);
    let xml = file(".xml");
    assert!(
        xml.contains("<configuration of=\"ORD-0001\" digest=\""),
        "{xml}"
    );
    assert!(xml.contains("a &amp; b"), "{xml}");
    assert!(file("manifest.json").contains("\"configuration\""));
    /* and the way back gives it to the source again */
    assert_eq!(done(&dir, &[&xml, "--from-xml"]).trim_end(), src);
}

#[test]
fn a_series_keeps_the_positions_and_its_bundles_leave_them_out() {
    let dir = scratch("series");
    done(&dir, &["--new-series", "a", "--out", "."]);
    let order = |name: &str| format!("[block'{name}' [ref'EMS'] [nt'a']]");
    done(
        &dir,
        &["--bundle", "--out", "EMS-001", &order("ORD-0001-a")],
    );
    let bare = read(&dir, "EMS-001/EMS.json");
    let of = |n: &str| {
        let xml = read(&dir, &format!("EMS-001/open/{n}/{n}.xml"));
        let line = xml
            .lines()
            .find(|l| l.contains("<configuration"))
            .map(str::to_string);
        xml.split_once("</configuration>")
            .and(line)
            .expect("a configuration")
    };
    /* the source goes in without its front-matter, and the EMS.json takes it */
    done(
        &dir,
        &[
            "--bundle",
            "--out",
            "EMS-001",
            &format!("{PLACED}{}", order("ORD-0002-b")),
        ],
    );
    assert_eq!(
        read(&dir, "EMS-001/open/ORD-0002/ORD-0002.pgml"),
        order("ORD-0002-b")
    );
    let cfg = glyph_json::parse(&read(&dir, "EMS-001/EMS.json")).expect("JSON");
    let at = cfg
        .get("positions")
        .and_then(|p| p.get("ORD-0002"))
        .and_then(|p| p.get("nt'a'"))
        .and_then(|p| p.get("x"));
    assert_eq!(at, Some(&Json::Num(80.0)));
    /* a third, bundled over a configuration that holds them, says the same */
    done(
        &dir,
        &["--bundle", "--out", "EMS-001", &order("ORD-0003-c")],
    );
    assert_eq!(of("ORD-0003"), of("ORD-0001"));
    assert_eq!(
        glyph_json::parse(&bare)
            .expect("JSON")
            .obj()
            .map(<[_]>::len),
        cfg.obj().map(|kv| kv.len() - 1)
    );
    /* the rest of a configuration is the series' own */
    let run = glyph(
        &dir,
        &[
            "--bundle",
            "--out",
            "EMS-001",
            &format!("{FRONT}{}", order("ORD-0004-d")),
        ],
    );
    assert_eq!(run.status.code(), Some(2));
    assert!(!dir.join("EMS-001/open/ORD-0004").exists());
}
