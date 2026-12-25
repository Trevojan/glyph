//! glyph-lsp — The language server, `glyph --lsp` (M12–M15). No JS oracle: a new
//! capability, and its first is the hover on a PIN (EMS-004 ORD-0007, PS-8 c).
//!
//! It speaks the Language Server Protocol on stdio, and holds each open document
//! whole. The transport is the header and the length the protocol sets, over
//! `glyph-json`: one editor, one request at a time, so no crate is brought for it.
//!
//! The protocol counts a character in UTF-16 units, as the engine counts its
//! offsets, so a position is a line's start plus the character and nothing is
//! converted.

use glyph_json::{Json, parse as parse_json, stringify};
use glyph_parse::pins::{Pin, pins};
use glyph_parse::{Opts, parse};
use glyph_stores::{Context, Registered};
use glyph_version::VERSION;
use std::collections::HashMap;
use std::io::{BufRead, Error, ErrorKind, Read, Result, Write};

/// The errors of JSON-RPC and of the protocol that this server answers.
const PARSE_ERROR: i32 = -32700;
const METHOD_NOT_FOUND: i32 = -32601;
const INVALID_PARAMS: i32 = -32602;
const NOT_INITIALIZED: i32 = -32002;

/// How much of what a PIN pins the hover quotes.
const QUOTED: usize = 48;

fn text(s: &str) -> Json {
    Json::Str(s.into())
}
fn num(n: usize) -> Json {
    Json::Num(n as f64)
}
fn obj(kv: Vec<(&str, Json)>) -> Json {
    Json::Obj(kv.into_iter().map(|(k, v)| (k.into(), v)).collect())
}
/// `at(v, ["textDocument", "uri"])`.
fn at<'a>(v: &'a Json, path: &[&str]) -> Option<&'a Json> {
    path.iter().try_fold(v, |v, k| v.get(k))
}

/// A document as the protocol addresses it: its UTF-16 units, and where each
/// line starts. A line ends at `\n`, `\r\n` or `\r`.
struct Lines {
    units: Vec<u16>,
    starts: Vec<usize>,
}

impl Lines {
    fn of(src: &str) -> Lines {
        let units: Vec<u16> = src.encode_utf16().collect();
        let (cr, lf) = (u16::from(b'\r'), u16::from(b'\n'));
        let ends =
            |i: usize| units[i] == lf || (units[i] == cr && units.get(i + 1).copied() != Some(lf));
        let mut starts = vec![0];
        starts.extend((0..units.len()).filter(|&i| ends(i)).map(|i| i + 1));
        Lines { units, starts }
    }
    fn line_of(&self, offset: usize) -> usize {
        self.starts.partition_point(|&s| s <= offset) - 1
    }
    /// A character past the end of its line is the end of the line.
    fn offset(&self, line: usize, character: usize) -> Option<usize> {
        let start = *self.starts.get(line)?;
        let end = self
            .starts
            .get(line + 1)
            .copied()
            .unwrap_or(self.units.len());
        Some(start.saturating_add(character).min(end))
    }
    fn position(&self, offset: usize) -> Json {
        let line = self.line_of(offset);
        obj(vec![
            ("line", num(line)),
            ("character", num(offset - self.starts[line])),
        ])
    }
    /// The line from an offset on, cut where the hover stops quoting.
    fn quoted(&self, offset: usize) -> String {
        let line = String::from_utf16_lossy(&self.units[offset..]);
        let line = line.split(['\r', '\n']).next().unwrap_or("");
        match line.char_indices().nth(QUOTED) {
            Some((cut, _)) => format!("{} […]", &line[..cut]),
            None => line.into(),
        }
    }
}

/// What a PIN pins, a line for each element, in the words the app's hover uses;
/// a chain says that each of its types is pinned (PS-5 b). One with a form, or
/// with no type, pins none and says nothing.
fn said(pin: &Pin, lines: &Lines, span: impl Fn(usize) -> Option<usize>, pt: bool) -> Vec<String> {
    if pin.form.is_some() {
        return Vec::new();
    }
    let pinned = if pt { "fixa" } else { "pins" };
    let mut out = Vec::new();
    for (ty, ids) in &pin.types {
        if ids.is_empty() {
            let none = if pt { "nada" } else { "nothing" };
            out.push(format!("{pinned} {ty}: {none}"));
        }
        for s in ids.iter().filter_map(|&id| span(id)) {
            let line = if pt { "linha" } else { "line" };
            let n = lines.line_of(s) + 1;
            out.push(format!("{pinned} {ty} · {line} {n}: {}", lines.quoted(s)));
        }
    }
    if pin.types.len() > 1 {
        out.push(
            if pt {
                "cada tipo da cadeia é fixado"
            } else {
                "each type of the chain is pinned"
            }
            .into(),
        );
    }
    out
}

/// The hover at a position: what the PIN there pins, or null. The PINs an
/// expansion wrote stand at the call, and the call says them all.
fn hover(src: &str, line: usize, character: usize, pt: bool) -> Json {
    let lines = Lines::of(src);
    let Some(offset) = lines.offset(line, character) else {
        return Json::Null;
    };
    let opts = Opts {
        en: !pt,
        registered: Registered::repository(),
        ..Opts::new(Context::repository())
    };
    let Ok(read) = parse(src, &opts) else {
        return Json::Null;
    };
    let start = |id: usize| read.tree.source_at(id).map(|(s, _)| s);
    let mut here = None;
    let mut out = Vec::new();
    for pin in pins(&read.tree) {
        if let Some((s, e)) = read.tree.source_at(pin.id)
            && (s..e).contains(&offset)
        {
            here = Some((s, e));
            out.extend(said(&pin, &lines, start, pt));
        }
    }
    let Some((s, e)) = here.filter(|_| !out.is_empty()) else {
        return Json::Null;
    };
    obj(vec![
        (
            "contents",
            /* the source is quoted, so nothing in it is read as markup */
            obj(vec![
                ("kind", text("plaintext")),
                ("value", text(&out.join("\n"))),
            ]),
        ),
        (
            "range",
            obj(vec![
                ("start", lines.position(s)),
                ("end", lines.position(e)),
            ]),
        ),
    ])
}

/// One session: the documents open in the editor, and its language.
#[derive(Default)]
pub struct Server {
    open: HashMap<String, String>,
    pt: bool,
    initialized: bool,
    /// `shutdown` came, so `exit` ends well.
    shut: bool,
    /// The code `exit` ended the session with.
    ended: Option<i32>,
}

impl Server {
    /// Take one message and give what answers it: a request is always answered,
    /// a notification never.
    pub fn take(&mut self, body: &str) -> Option<String> {
        let reply = |id: Json, key: &str, v: Json| {
            Some(stringify(&obj(vec![
                ("jsonrpc", text("2.0")),
                ("id", id),
                (key, v),
            ])))
        };
        let refusal = |code: i32, message: &str| {
            obj(vec![
                ("code", Json::Num(f64::from(code))),
                ("message", text(message)),
            ])
        };
        let msg = match parse_json(body) {
            Ok(m) => m,
            Err(e) => return reply(Json::Null, "error", refusal(PARSE_ERROR, &e)),
        };
        let method = msg.get("method").and_then(Json::str).unwrap_or("");
        let params = msg.get("params").cloned().unwrap_or(Json::Null);
        match msg.get("id") {
            None => {
                self.notified(method, &params);
                None
            }
            /* the answer to a request this server never makes */
            Some(_) if method.is_empty() => None,
            Some(id) => match self.asked(method, &params) {
                Ok(v) => reply(id.clone(), "result", v),
                Err((code, m)) => reply(id.clone(), "error", refusal(code, &m)),
            },
        }
    }

    fn asked(&mut self, method: &str, params: &Json) -> std::result::Result<Json, (i32, String)> {
        if method == "initialize" {
            self.initialized = true;
            self.pt = params
                .get("locale")
                .and_then(Json::str)
                .is_some_and(|l| l.to_lowercase().split(['-', '_']).next() == Some("pt"));
            return Ok(obj(vec![
                (
                    "capabilities",
                    obj(vec![
                        ("positionEncoding", text("utf-16")),
                        /* each change brings the document whole */
                        ("textDocumentSync", num(1)),
                        ("hoverProvider", Json::Bool(true)),
                    ]),
                ),
                (
                    "serverInfo",
                    obj(vec![
                        ("name", text("glyph-lsp")),
                        ("version", text(VERSION)),
                    ]),
                ),
            ]));
        }
        if !self.initialized {
            return Err((NOT_INITIALIZED, format!("{method} before initialize")));
        }
        match method {
            "shutdown" => {
                self.shut = true;
                Ok(Json::Null)
            }
            "textDocument/hover" => {
                let whole = |path: &[&str]| {
                    at(params, path)
                        .and_then(Json::num)
                        .filter(|n| *n >= 0.0)
                        .map(|n| n as usize)
                };
                let uri = at(params, &["textDocument", "uri"]).and_then(Json::str);
                let (Some(uri), Some(line), Some(character)) = (
                    uri,
                    whole(&["position", "line"]),
                    whole(&["position", "character"]),
                ) else {
                    return Err((
                        INVALID_PARAMS,
                        "a hover names a document and a position".into(),
                    ));
                };
                match self.open.get(uri) {
                    Some(src) => Ok(hover(src, line, character, self.pt)),
                    None => Err((INVALID_PARAMS, format!("{uri} is not open"))),
                }
            }
            _ => Err((METHOD_NOT_FOUND, format!("no such method: {method}"))),
        }
    }

    fn notified(&mut self, method: &str, params: &Json) {
        let doc = |k: &str| {
            at(params, &["textDocument", k])
                .and_then(Json::str)
                .map(String::from)
        };
        match method {
            "textDocument/didOpen" => {
                if let (Some(uri), Some(src)) = (doc("uri"), doc("text")) {
                    self.open.insert(uri, src);
                }
            }
            "textDocument/didChange" => {
                let last = params
                    .get("contentChanges")
                    .and_then(Json::arr)
                    .and_then(<[Json]>::last)
                    .and_then(|c| c.get("text"))
                    .and_then(Json::str);
                if let (Some(uri), Some(src)) = (doc("uri"), last) {
                    self.open.insert(uri, src.into());
                }
            }
            "textDocument/didClose" => {
                if let Some(uri) = doc("uri") {
                    self.open.remove(&uri);
                }
            }
            "exit" => self.ended = Some(i32::from(!self.shut)),
            _ => {}
        }
    }
}

/// The next message, or `None` where the editor closed the stream between two.
fn read_message(input: &mut impl BufRead) -> Result<Option<String>> {
    let broken = |m: &str| Error::new(ErrorKind::InvalidData, m);
    let mut length = None;
    let mut first = true;
    loop {
        let mut line = String::new();
        if input.read_line(&mut line)? == 0 {
            return if first {
                Ok(None)
            } else {
                Err(ErrorKind::UnexpectedEof.into())
            };
        }
        first = false;
        let line = line.trim_end();
        if line.is_empty() {
            break;
        }
        if let Some((name, value)) = line.split_once(':')
            && name.trim().eq_ignore_ascii_case("content-length")
        {
            length = Some(
                value
                    .trim()
                    .parse::<u64>()
                    .map_err(|_| broken("Content-Length is not a number"))?,
            );
        }
    }
    let length = length.ok_or_else(|| broken("a message with no Content-Length"))?;
    let mut body = Vec::new();
    if input.take(length).read_to_end(&mut body)? as u64 != length {
        return Err(ErrorKind::UnexpectedEof.into());
    }
    Ok(Some(String::from_utf8_lossy(&body).into_owned()))
}

/// Serve one editor until it says `exit` or closes the stream: the code the
/// process ends with, 0 only after a `shutdown`.
pub fn serve(input: &mut impl BufRead, output: &mut impl Write) -> Result<i32> {
    let mut server = Server::default();
    while let Some(body) = read_message(input)? {
        if let Some(answer) = server.take(&body) {
            write!(output, "Content-Length: {}\r\n\r\n{answer}", answer.len())?;
            output.flush()?;
        }
        if let Some(code) = server.ended {
            return Ok(code);
        }
    }
    Ok(i32::from(!server.shut))
}
