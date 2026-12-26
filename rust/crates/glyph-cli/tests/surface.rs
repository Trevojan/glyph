//! EMS-004 ORD-0005, the answers of 2026-12-26: a series started by a command
//! (EM-1 a), and an Order saved over itself while it has not started, or by
//! the new Order that overrides it (EM-2 c). Expected values from
//! INTAKE-EMS-SURFACE.md §3.

#[path = "../../../testkit/oracle.rs"]
mod oracle;

use oracle::Must;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

fn scratch(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("glyph-surface-{name}-{}", std::process::id()));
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

fn said(b: &[u8]) -> String {
    String::from_utf8_lossy(b).into_owned()
}

fn read(dir: &Path, path: &str) -> String {
    fs::read_to_string(dir.join(path)).unwrap_or_else(|e| panic!("{path}: {e}"))
}

/// A run that ends well, and what it said.
fn done(dir: &Path, args: &[&str]) -> String {
    let run = glyph(dir, args);
    assert_eq!(
        run.status.code(),
        Some(0),
        "{args:?}: {}",
        said(&run.stderr)
    );
    said(&run.stdout)
}

fn refused(dir: &Path, args: &[&str], code: &str) {
    let run = glyph(dir, args);
    assert_eq!(run.status.code(), Some(2), "{args:?}");
    assert!(
        said(&run.stderr).contains(code),
        "{args:?}: {}",
        said(&run.stderr)
    );
}

#[test]
fn a_series_is_started_with_the_next_number_and_takes_an_order() {
    let dir = scratch("start");
    fs::create_dir_all(dir.join("EMS-004")).expect("a series");
    let out = done(&dir, &["--new-series", "Água & \"sal\"", "--out", "."]);
    assert!(out.contains("EMS-005"), "{out}");
    let mut held: Vec<String> = fs::read_dir(dir.join("EMS-005"))
        .expect("the series")
        .map(|e| e.expect("it").file_name().to_string_lossy().into_owned())
        .collect();
    held.sort();
    assert_eq!(held, ["EMS-005.pgml", "EMS.json", "README.md"]);
    let cfg = oracle::parse(&read(&dir, "EMS-005/EMS.json")).expect("JSON");
    assert_eq!(cfg.s("id"), "EMS-005");
    assert_eq!(cfg.s("title"), "Água & \"sal\"");
    assert_eq!(cfg.s("state"), "open");
    assert!(cfg.a("conventions").is_empty());
    let diag = done(&dir, &["--file", "EMS-005/EMS-005.pgml", "--diag"]);
    assert_eq!(diag.trim(), "sem diagnósticos.");

    done(
        &dir,
        &[
            "--bundle",
            "--out",
            "EMS-005",
            "[block'ORD-0001-a' [ref'EMS']]",
        ],
    );
    assert!(dir.join("EMS-005/open/ORD-0001").is_dir());
    done(&dir, &["--check", "."]);

    for bad in ["", "  ", "two\nlines", "--"] {
        refused(&dir, &["--new-series", bad, "--out", "."], "SeriesTitle");
    }
    refused(
        &dir,
        &["--new-series", "x", "--out", "gone"],
        "SeriesFolder",
    );
    assert!(!dir.join("EMS-006").exists());
}

/// A series with `ORD-0001` open and `ORD-0002` in `queued/`.
fn two(name: &str) -> PathBuf {
    let dir = scratch(name);
    done(&dir, &["--new-series", "a probe", "--out", "."]);
    for (into, src) in [
        (
            "EMS-001",
            "[block'ORD-0001-a'\n  [ref'EMS']\n  [tgt'one']\n];",
        ),
        (
            "EMS-001/queued",
            "[block'ORD-0002-b'\n  [ref'EMS']\n  [tgt'two']\n];",
        ),
    ] {
        done(&dir, &["--bundle", "--out", into, src]);
    }
    dir
}

#[test]
fn an_order_that_has_not_started_is_written_over_in_place() {
    let dir = two("queued");
    let src = "[block'ORD-0002-b'\n  [ref'EMS']\n  [tgt'three']\n];";
    let args = ["--bundle", "--over", "ORD-0002", "--out", "EMS-001", src];
    let dry = done(&dir, &args);
    assert!(
        dry.contains("  -   [tgt'two']\n  +   [tgt'three']"),
        "{dry}"
    );
    assert!(dry.contains("nothing written"), "{dry}");
    let at = "EMS-001/queued/ORD-0002/ORD-0002.pgml";
    assert!(read(&dir, at).contains("two"), "a dry run wrote");

    done(&dir, &[&args[..], &["--yes"]].concat());
    assert_eq!(read(&dir, at), src);
    assert!(read(&dir, "EMS-001/queued/ORD-0002/ORD-0002.xml").contains("three"));
    let left: Vec<String> = fs::read_dir(dir.join("EMS-001/queued"))
        .expect("queued/")
        .map(|e| e.expect("it").file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(left, ["ORD-0002"], "nothing stands beside it");
    done(&dir, &["--check", "."]);

    /* a claim the series does not answer refuses, and the Order is as it was */
    let bad = "[block'ORD-0002-b' [ref'nem']]";
    refused(
        &dir,
        &[
            "--bundle", "--over", "ORD-0002", "--out", "EMS-001", "--yes", bad,
        ],
        "NemOutsideNem",
    );
    assert_eq!(read(&dir, at), src);
}

#[test]
fn a_started_order_stays_and_the_new_one_overrides_it() {
    let dir = two("started");
    let old = read(&dir, "EMS-001/open/ORD-0001/ORD-0001.pgml");
    let src = old.replace("one", "uno");
    let args = ["--bundle", "--over", "ORD-0001", "--out", "EMS-001", &src];
    let dry = done(&dir, &args);
    assert!(
        dry.contains("EMS-001/open/ORD-0003, which overrides it"),
        "{dry}"
    );
    assert!(dry.contains("  +   [ovr[ref'ORD-0001']]"), "{dry}");
    assert!(
        !dir.join("EMS-001/open/ORD-0003").exists(),
        "a dry run wrote"
    );

    done(&dir, &[&args[..], &["--yes"]].concat());
    assert_eq!(read(&dir, "EMS-001/open/ORD-0001/ORD-0001.pgml"), old);
    assert_eq!(
        read(&dir, "EMS-001/open/ORD-0003/ORD-0003.pgml"),
        "[block'ORD-0003-a'\n  [ref'EMS']\n  [ovr[ref'ORD-0001']]\n  [tgt'uno']\n];"
    );
    let man =
        oracle::parse(&read(&dir, "EMS-001/open/ORD-0003/ORD-0003.manifest.json")).expect("JSON");
    let kinds: Vec<(&str, &str)> = man
        .a("relates")
        .iter()
        .map(|r| (r.s("order"), r.s("kind")))
        .collect();
    assert_eq!(kinds, [("EMS", "reference"), ("ORD-0001", "override")]);
    done(&dir, &["--check", "."]);

    /* a claim the author wrote stands, and none is added to it */
    let own = "[block'ORD-0001-a' [ref'EMS'] [instof[ref'ORD-0001']] [tgt'x']]";
    let dry = done(
        &dir,
        &["--bundle", "--over", "ORD-0001", "--out", "EMS-001", own],
    );
    assert!(!dry.contains("[ovr["), "{dry}");

    /* the same source is no edit, and an Order that is not there is named */
    let same = done(
        &dir,
        &[
            "--bundle", "--over", "ORD-0001", "--yes", "--out", "EMS-001", &old,
        ],
    );
    assert!(same.contains("holds this source already"), "{same}");
    refused(
        &dir,
        &["--bundle", "--over", "ORD-0009", "--out", "EMS-001", &old],
        "OverAbsent",
    );
}

/// The same for a loose Order, which is one zip.
#[test]
fn a_loose_order_is_saved_as_one_of_a_series_is() {
    let dir = scratch("loose");
    fs::create_dir_all(dir.join("NEM")).expect("NEM");
    done(
        &dir,
        &["--bundle", "--out", "NEM/queued", "[block'x' [ref'nem']]"],
    );
    done(&dir, &["--bundle", "--out", "NEM", "[block'y' [ref'nem']]"]);
    let over = |id: &str, src: &str| {
        done(
            &dir,
            &["--bundle", "--over", id, "--yes", "--out", "NEM", src],
        )
    };
    over("ORD-0001", "[block'x2' [ref'nem']]");
    over("ORD-0002", "[block'y2' [ref'nem']]");
    let source = |zip: &str, id: &str| {
        let held = glyph_bundle::zip_entries(&fs::read(dir.join(zip)).expect(zip)).expect("a zip");
        let (_, b) = held
            .iter()
            .find(|(n, _)| *n == format!("{id}.pgml"))
            .expect("it");
        said(b)
    };
    assert_eq!(
        source("NEM/queued/ORD-0001.zip", "ORD-0001"),
        "[block'x2' [ref'nem']]"
    );
    assert_eq!(
        source("NEM/ORD-0002.zip", "ORD-0002"),
        "[block'y' [ref'nem']]"
    );
    assert_eq!(
        source("NEM/ORD-0003.zip", "ORD-0003"),
        "[block'y2' [ref'nem'] [ovr[ref'ORD-0002']]]"
    );
    done(&dir, &["--check", "."]);
}
