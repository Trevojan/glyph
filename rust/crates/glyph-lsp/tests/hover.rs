//! EMS-004 ORD-0007, PS-8 c: the hover on a PIN, through the language server.
//! The probes come from the answers of INTAKE-PIN-SELECTOR.md §5, and from the
//! messages of the Language Server Protocol 3.17.

use glyph_json::{Json, parse, stringify};
use glyph_lsp::{Server, serve};

fn s(v: &str) -> String {
    stringify(&Json::Str(v.into()))
}
fn started(locale: &str) -> Server {
    let mut server = Server::default();
    let init = format!(
        r#"{{"jsonrpc":"2.0","id":0,"method":"initialize","params":{{"locale":{}}}}}"#,
        s(locale)
    );
    let said = server.take(&init).expect("initialize is answered");
    assert!(said.contains(r#""hoverProvider":true"#), "{said}");
    assert!(said.contains(r#""positionEncoding":"utf-16""#), "{said}");
    server
}
fn open(server: &mut Server, src: &str) {
    let said = server.take(&format!(
        r#"{{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{{"textDocument":{{"uri":"u","languageId":"pgml","version":1,"text":{}}}}}}}"#,
        s(src)
    ));
    assert_eq!(said, None, "a notification is never answered");
}
fn hover(server: &mut Server, line: usize, character: usize) -> Json {
    let said = server
        .take(&format!(
            r#"{{"jsonrpc":"2.0","id":7,"method":"textDocument/hover","params":{{"textDocument":{{"uri":"u"}},"position":{{"line":{line},"character":{character}}}}}}}"#
        ))
        .expect("a request is answered");
    let said = parse(&said).unwrap();
    assert_eq!(said.get("id"), Some(&Json::Num(7.0)));
    said.get("result")
        .cloned()
        .unwrap_or_else(|| panic!("{said:?}"))
}
fn value(h: &Json) -> &str {
    h.get("contents")
        .and_then(|c| c.get("value"))
        .and_then(Json::str)
        .unwrap_or_else(|| panic!("{h:?}"))
}
fn at(src: &str, locale: &str, line: usize, character: usize) -> Json {
    let mut server = started(locale);
    open(&mut server, src);
    hover(&mut server, line, character)
}

#[test]
fn a_pin_says_the_last_of_its_type_before_it() {
    let h = at("[rev'a']\n[rev'b']\n[pin-rev]", "en", 2, 1);
    assert_eq!(value(&h), "pins rev · line 2: [rev'b']");
    assert_eq!(
        h.get("range").map(stringify).unwrap(),
        r#"{"start":{"line":2,"character":0},"end":{"line":2,"character":4}}"#
    );
}

#[test]
fn it_says_every_one_where_none_stands_before_it() {
    assert_eq!(
        value(&at("[pin-rev]\n[rev'a']\n[rev'b']", "en", 0, 0)),
        "pins rev · line 2: [rev'a']\npins rev · line 3: [rev'b']"
    );
}

#[test]
fn a_chain_says_that_each_of_its_types_is_pinned() {
    assert_eq!(
        value(&at("[rev'a'][pin-rev-crit]", "en", 0, 9)),
        "pins rev · line 1: [rev'a'][pin-rev-crit]\npins crit: nothing\neach type of the chain is pinned"
    );
}

#[test]
fn it_speaks_the_language_of_the_editor() {
    for locale in ["pt-br", "pt", "pt_BR"] {
        assert_eq!(
            value(&at("[rev'a']\n[pin-rev-crit]", locale, 1, 0)),
            "fixa rev · linha 1: [rev'a']\nfixa crit: nada\ncada tipo da cadeia é fixado"
        );
    }
}

#[test]
fn nothing_is_said_where_no_pin_pins() {
    /* another command, past the token, a form of its own, and past the end */
    for (src, line, character) in [
        ("[rev'a'][pin-rev]", 0, 1),
        ("[rev'a'][pin-rev]", 0, 12),
        ("[pin-if'ok'[nt'x']]", 0, 1),
        ("[rev'a'][pin-rev]", 9, 0),
    ] {
        assert_eq!(at(src, "en", line, character), Json::Null, "{src}");
    }
}

#[test]
fn a_character_is_a_utf16_unit_and_a_line_ends_three_ways() {
    let h = at(
        "[nt'\u{1F600}'][rev'a']\r\n[nt'x']\r[nt'\u{1F600}'][pin-rev]",
        "en",
        2,
        8,
    );
    assert_eq!(value(&h), "pins rev · line 1: [rev'a']");
    assert_eq!(
        h.get("range").map(stringify).unwrap(),
        r#"{"start":{"line":2,"character":8},"end":{"line":2,"character":12}}"#
    );
    assert_eq!(
        at("[nt'\u{1F600}'][rev'a'][pin-rev]", "en", 0, 15),
        Json::Null
    );
}

#[test]
fn a_long_line_is_cut_where_the_quote_ends() {
    let src = format!("[rev'{}']\n[pin-rev]", "\u{1F600}".repeat(60));
    assert_eq!(
        value(&at(&src, "en", 1, 0)),
        format!("pins rev · line 1: [rev'{} […]", "\u{1F600}".repeat(43))
    );
}

#[test]
fn a_change_and_a_close_are_heard() {
    let mut server = started("en");
    open(&mut server, "[rev'a'][pin-rev]");
    let change = r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"u","version":2},"contentChanges":[{"text":"[pin-rev]"}]}}"#;
    assert_eq!(server.take(change), None);
    assert_eq!(value(&hover(&mut server, 0, 0)), "pins rev: nothing");
    let close = r#"{"jsonrpc":"2.0","method":"textDocument/didClose","params":{"textDocument":{"uri":"u"}}}"#;
    assert_eq!(server.take(close), None);
    let ask = r#"{"jsonrpc":"2.0","id":1,"method":"textDocument/hover","params":{"textDocument":{"uri":"u"},"position":{"line":0,"character":0}}}"#;
    assert!(server.take(ask).unwrap().contains("u is not open"));
}

#[test]
fn what_it_does_not_answer_is_refused_by_name() {
    let mut fresh = Server::default();
    let early = fresh.take(r#"{"jsonrpc":"2.0","id":1,"method":"shutdown"}"#);
    assert!(early.unwrap().contains("-32002"));
    let mut server = started("en");
    for (body, code) in [
        (
            r#"{"jsonrpc":"2.0","id":"x","method":"textDocument/rename"}"#,
            "-32601",
        ),
        (
            r#"{"jsonrpc":"2.0","id":2,"method":"textDocument/hover","params":{}}"#,
            "-32602",
        ),
        ("{", "-32700"),
    ] {
        let said = server.take(body).unwrap();
        assert!(said.contains(code), "{said}");
    }
    assert_eq!(
        server.take(r#"{"jsonrpc":"2.0","method":"$/unknown"}"#),
        None
    );
}

#[test]
fn the_stream_is_framed_and_ends_by_exit() {
    let framed = |bodies: &[&str]| {
        bodies
            .iter()
            .map(|b| format!("Content-Length: {}\r\n\r\n{b}", b.len()))
            .collect::<String>()
    };
    let run = |input: &str| {
        let mut out = Vec::new();
        let code = serve(&mut input.as_bytes(), &mut out);
        (code.ok(), String::from_utf8(out).unwrap())
    };
    let init = r#"{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"locale":"é"}}"#;
    let shut = r#"{"jsonrpc":"2.0","id":1,"method":"shutdown"}"#;
    let exit = r#"{"jsonrpc":"2.0","method":"exit"}"#;
    let (code, said) = run(&framed(&[init, shut, exit, shut]));
    assert_eq!(code, Some(0));
    assert!(said.starts_with("Content-Length: "), "{said}");
    assert!(
        said.ends_with(r#"{"jsonrpc":"2.0","id":1,"result":null}"#),
        "{said}"
    );
    assert_eq!(
        run(&framed(&[init, exit])).0,
        Some(1),
        "exit with no shutdown"
    );
    assert_eq!(run(&framed(&[init])).0, Some(1), "the editor went away");
    assert_eq!(
        run("Content-Length: 9\r\n\r\n{").0,
        None,
        "a body cut short"
    );
    assert_eq!(run("Content-Type: x\r\n\r\n{}").0, None, "no length");
}
