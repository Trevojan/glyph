//! EMS-004 ORD-0007, PS-8 c: `glyph --lsp` is the language server on stdio, the
//! process an editor starts. What it answers is held in `glyph-lsp`.

use std::io::Write;
use std::process::{Command, Stdio};

#[test]
fn the_binary_serves_an_editor_on_stdio() {
    let run = |bodies: &[&str]| {
        let mut child = Command::new(env!("CARGO_BIN_EXE_glyph"))
            .arg("--lsp")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("glyph starts");
        let mut stdin = child.stdin.take().expect("stdin");
        for b in bodies {
            write!(stdin, "Content-Length: {}\r\n\r\n{b}", b.len()).expect("it reads");
        }
        drop(stdin);
        let out = child.wait_with_output().expect("it ends");
        (
            out.status.code(),
            String::from_utf8(out.stdout).expect("UTF-8"),
        )
    };
    let init = r#"{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"locale":"en"}}"#;
    let open = r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"u","text":"[rev'a'][pin-rev]"}}}"#;
    let ask = r#"{"jsonrpc":"2.0","id":1,"method":"textDocument/hover","params":{"textDocument":{"uri":"u"},"position":{"line":0,"character":9}}}"#;
    let shut = r#"{"jsonrpc":"2.0","id":2,"method":"shutdown"}"#;
    let exit = r#"{"jsonrpc":"2.0","method":"exit"}"#;
    let (code, said) = run(&[init, open, ask, shut, exit]);
    assert_eq!(code, Some(0));
    assert_eq!(said.matches("Content-Length: ").count(), 3, "{said}");
    assert!(said.contains("pins rev · line 1: [rev'a']"), "{said}");
    assert_eq!(run(&[init]).0, Some(1), "the editor went away");
}
