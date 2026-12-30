//! EMS-001 ORD-0013, path A of the measured installer paths: the binary is the
//! app and its own installer.
//!
//! `glyph --serve` answers the page and its scripts out of the binary, and
//! `POST /engine` with the engine, on its own localhost origin, so no node runs
//! anywhere. The port is fixed, 8732, because the page keeps the user's moulds
//! in the browser's storage, and that storage belongs to an origin, port
//! included. `--port N` moves it, and `--port 0` takes any free port and prints
//! it, for the tests. `--orders <folder>` opens a folder of Orders, and
//! `/orders` answers its series for the page (EMS-004 ORD-0004, `series.rs`).
//!
//! The engine answers with the stores of the user's machine,
//! `%APPDATA%\Glyph\stores\`, when they are there, and with the repository's
//! otherwise. `glyph --install` seeds that folder with the repository's stores,
//! the basic templates for examples, and never overwrites a store a user
//! already holds (question 11 of the return). It copies the binary to
//! `%LOCALAPPDATA%\Programs\Glyph\`, writes a Start-menu shortcut that runs
//! `--serve`, and writes the uninstall entry under `HKCU` with `reg.exe`.
//! `--uninstall` takes all of that back and leaves the stores, which are the
//! user's. `--no-register` leaves the registry alone, for the tests, and
//! `--no-open` leaves the app closed.
//!
//! EMS-001 ORD-0014: the app opens in a window of its own, `msedge --app` on the
//! page the engine serves, with no crate. The window has a profile of its own,
//! `%LOCALAPPDATA%\Glyph\window`, so Edge cannot hand it to the user's browser, and
//! the engine stops when Edge has left that profile: the process started has ended,
//! and so has the `lockfile` Edge holds there for as long as a browser runs on it.
//! Where Edge is missing the page opens in the default browser and the engine stays
//! up until its console closes.
//!
//! EMS-004 ORD-0003: the window is `glyph-shell` where it stands beside this
//! binary, ahead of Edge: the build writes it into the same folder, and
//! `--install` copies it beside the installed copy. The engine stops when the
//! shell ends, its last window closed; no profile is waited on for it.
//!
//! The installed copy is this binary marked as a Windows program, so the shortcut
//! opens no console behind the window; the binary itself stays a console program,
//! because it is also the CLI.
//!
//! Run with no argument from a console, as a double-click does, the binary
//! installs itself when it is not the installed copy, and the installed copy serves.
//!
//! `glyph --serve` typed in a terminal on Windows hands over to a copy of itself
//! with no console and ends, so the terminal is free and no console stays beside
//! the window (`hands_over`, the Regent, 2026-12-17).

use crate::series::{self, Opened};
use glyph_json::Json;
use glyph_stores::Context;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::sync::{Arc, RwLock};

pub const PORT: u16 = 8732;
const ENTRY: &str = "/glyph-engine-alias.html";

macro_rules! page {
    ($($path:literal),* $(,)?) => {
        &[$(($path, include_bytes!(concat!("../../../../", $path)) as &[u8])),*]
    };
}

/// The page and every script it loads, as the repository holds them: the
/// interface only, since the engine answering `/engine` is this binary and no
/// file of the JS engine is on the page (EMS-004 ORD-0002).
pub const PAGE: &[(&str, &[u8])] = page!(
    "glyph-engine-alias.html",
    "glyph-engine.css",
    ".scope/asset/favicon.ico",
    "scripts/glyph-edit.js",
    "scripts/glyph-graph.js",
    "scripts/glyph-icons.js",
    "scripts/glyph-moulds.js",
    "scripts/glyph-nav.js",
    "scripts/glyph-packages.js",
    "scripts/glyph-plane.js",
    "scripts/glyph-profile.js",
    "scripts/glyph-series.js",
    "scripts/glyph-targets.js",
    "scripts/glyph-transport.js",
    "scripts/glyph-ui.js",
    "scripts/glyph-zip.js",
);

/// The stores the installer seeds: the repository's, the basic ones.
const SEED: &[(&str, &str)] = &[
    (
        "templates.json",
        include_str!("../../../../.guidelines/.sources/templates.json"),
    ),
    (
        "rules.json",
        include_str!("../../../../.guidelines/.sources/rules.json"),
    ),
    (
        "expansions.json",
        include_str!("../../../../.guidelines/.sources/expansions.json"),
    ),
];

fn content_type(path: &str) -> &'static str {
    match path.rsplit('.').next() {
        Some("html") => "text/html; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("js") => "text/javascript; charset=utf-8",
        Some("ico") => "image/x-icon",
        _ => "application/octet-stream",
    }
}

fn env_dir(name: &str) -> Option<PathBuf> {
    std::env::var_os(name)
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
}

/// `%APPDATA%\Glyph\stores`, where what a user keeps lives.
pub fn stores_dir() -> Option<PathBuf> {
    env_dir("APPDATA")
        .or_else(|| env_dir("XDG_CONFIG_HOME"))
        .map(|d| d.join("Glyph").join("stores"))
}

/// The machine's stores when the folder holds them, else the repository's.
/// A store that does not read is an error to say, never a store to guess.
pub fn machine_context() -> Result<Context, String> {
    let Some(dir) = stores_dir().filter(|d| d.join("templates.json").is_file()) else {
        return Ok(Context::repository().clone());
    };
    let read = |name: &str| -> Result<Option<Json>, String> {
        let p = dir.join(name);
        if !p.is_file() {
            return Ok(None);
        }
        let text = std::fs::read_to_string(&p).map_err(|e| format!("{}: {e}", p.display()))?;
        glyph_json::parse(&text)
            .map(Some)
            .map_err(|e| format!("{}: {e}", p.display()))
    };
    Ok(Context::new(
        read("templates.json")?,
        read("rules.json")?,
        read("expansions.json")?,
    ))
}

/// The folder of Orders the app has open, and where it keeps the last one the
/// page opened, so the next launch opens it (EM-3 a).
pub struct Folder {
    now: RwLock<Option<Arc<Opened>>>,
    kept: Option<PathBuf>,
}

impl Folder {
    /// The folder `--orders` names, else the one kept, where it still stands.
    fn new(orders: Option<&str>) -> Result<Folder, String> {
        let kept = stores_dir().and_then(|d| Some(d.parent()?.join("orders.json")));
        let last = || {
            let text = std::fs::read_to_string(kept.as_ref()?).ok()?;
            let folder = glyph_json::parse(&text).ok()?;
            Opened::new(folder.get("folder").and_then(Json::str)?).ok()
        };
        let now = match orders {
            Some(given) => Some(Opened::new(given)?),
            None => last(),
        };
        Ok(Folder {
            now: RwLock::new(now.map(Arc::new)),
            kept,
        })
    }

    pub fn get(&self) -> Option<Arc<Opened>> {
        self.now.read().ok()?.clone()
    }

    /// The folder the page names, opened and kept.
    pub fn open(&self, given: &str) -> Result<(), String> {
        let opened = Arc::new(Opened::new(given)?);
        if let Some(at) = &self.kept {
            let said = Json::Obj(vec![("folder".into(), Json::Str(given.into()))]);
            at.parent()
                .map_or(Ok(()), std::fs::create_dir_all)
                .and_then(|_| std::fs::write(at, glyph_json::stringify(&said) + "\n"))
                .map_err(|e| format!("{}: {e}", at.display()))?;
        }
        *self.now.write().map_err(|e| e.to_string())? = Some(opened);
        Ok(())
    }
}

fn respond(out: &mut TcpStream, status: &str, ctype: &str, body: &[u8]) -> std::io::Result<()> {
    /* one write: a head and a body in two would wait on the peer's delayed ACK */
    let mut whole = format!("HTTP/1.1 {status}\r\nContent-Type: {ctype}\r\nContent-Length: {}\r\nCache-Control: no-store\r\n\r\n",
                            body.len()).into_bytes();
    whole.extend_from_slice(body);
    out.write_all(&whole)
}

fn connection(stream: TcpStream, ctx: Arc<Context>, opened: Arc<Folder>, port: u16) {
    let Ok(read_half) = stream.try_clone() else {
        return;
    };
    let mut reader = BufReader::new(read_half);
    let mut out = stream;
    let _ = out.set_nodelay(true);
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line).unwrap_or(0) == 0 {
            break;
        }
        let mut parts = line.split_whitespace();
        let (method, target) = (parts.next().unwrap_or(""), parts.next().unwrap_or("/"));
        let mut len = 0;
        let mut closing = false;
        let (mut host, mut origin, mut json) = (None::<String>, None::<String>, false);
        loop {
            let mut h = String::new();
            if reader.read_line(&mut h).unwrap_or(0) == 0 || h.trim_end().is_empty() {
                break;
            }
            if let Some((k, v)) = h.split_once(':') {
                if k.eq_ignore_ascii_case("content-length") {
                    len = v.trim().parse().unwrap_or(0);
                }
                closing |=
                    k.eq_ignore_ascii_case("connection") && v.trim().eq_ignore_ascii_case("close");
                if k.eq_ignore_ascii_case("host") {
                    host = Some(v.trim().to_string());
                }
                if k.eq_ignore_ascii_case("origin") {
                    origin = Some(v.trim().to_string());
                }
                json |= k.eq_ignore_ascii_case("content-type")
                    && v.trim()
                        .to_ascii_lowercase()
                        .starts_with("application/json");
            }
        }
        let mut body = vec![0; len];
        if reader.read_exact(&mut body).is_err() {
            break;
        }
        let path = target.split(['?', '#']).next().unwrap_or("/");
        /* the series on the served origin (EMS-004 ORD-0004) */
        let routed = series::answer(
            &opened,
            &series::Sent {
                method,
                path,
                host: host.as_deref(),
                origin: origin.as_deref(),
                json,
                body: &body,
                port,
            },
        );
        if let Some((status, answer)) = routed {
            let sent = respond(
                &mut out,
                status,
                "application/json; charset=utf-8",
                answer.as_bytes(),
            );
            if sent.is_err() || closing {
                break;
            }
            continue;
        }
        let sent = match (method, path) {
            ("POST", "/engine") => {
                let a = glyph_protocol::answer_in(&ctx, &String::from_utf8_lossy(&body));
                respond(
                    &mut out,
                    "200 OK",
                    "application/json; charset=utf-8",
                    a.as_bytes(),
                )
            }
            ("GET", "/") => {
                let head =
                    format!("HTTP/1.1 302 Found\r\nLocation: {ENTRY}\r\nContent-Length: 0\r\n\r\n");
                out.write_all(head.as_bytes())
            }
            ("GET", p) => match PAGE
                .iter()
                .find(|(name, _)| p.strip_prefix('/') == Some(*name))
            {
                Some((name, bytes)) => respond(&mut out, "200 OK", content_type(name), bytes),
                None => respond(
                    &mut out,
                    "404 Not Found",
                    "text/plain; charset=utf-8",
                    b"not part of the app",
                ),
            },
            _ => respond(
                &mut out,
                "405 Method Not Allowed",
                "text/plain; charset=utf-8",
                b"GET or POST /engine",
            ),
        };
        if sent.is_err() || closing {
            break;
        }
    }
}

fn open_browser(url: &str) {
    let r = if cfg!(windows) {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg(url).spawn()
    } else {
        Command::new("xdg-open").arg(url).spawn()
    };
    if r.is_err() {
        println!("open {url} in a browser");
    }
}

/// Edge where its installer puts it, for the machine or for this user.
fn edge() -> Option<PathBuf> {
    ["ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"]
        .iter()
        .filter_map(|v| env_dir(v))
        .map(|d| {
            d.join("Microsoft")
                .join("Edge")
                .join("Application")
                .join("msedge.exe")
        })
        .find(|p| p.is_file())
}

/// The shell's file name, as the build writes it.
const SHELL: &str = if cfg!(windows) {
    "glyph-shell.exe"
} else {
    "glyph-shell"
};

/// `glyph-shell` beside this binary (EMS-004 ORD-0003).
fn shell() -> Option<PathBuf> {
    let p = std::env::current_exe().ok()?.parent()?.join(SHELL);
    p.is_file().then_some(p)
}

/// A window the engine stops with: the process started, and, for Edge, the
/// `lockfile` the browser holds on the window's profile for as long as it runs.
struct Window {
    child: Child,
    lock: Option<PathBuf>,
}

fn open_shell(url: &str) -> Option<Window> {
    let child = hidden(Command::new(shell()?).arg(url)).spawn().ok()?;
    Some(Window { child, lock: None })
}

fn open_edge(url: &str) -> Option<Window> {
    let profile = places().ok()?.profile;
    let child = Command::new(edge()?)
        .args([
            format!("--app={url}"),
            format!("--user-data-dir={}", profile.display()),
        ])
        .args(["--no-first-run", "--no-default-browser-check"])
        .spawn()
        .ok()?;
    Some(Window {
        child,
        lock: Some(profile.join("lockfile")),
    })
}

fn open_window(url: &str) -> Option<Window> {
    open_shell(url).or_else(|| open_edge(url))
}

/// The app's window, and `None` when the page went to the default browser.
fn show(url: &str) -> Option<Window> {
    let window = open_window(url);
    if window.is_none() {
        open_browser(url);
    }
    window
}

/// The installed copy and the copy `detach` starts have no console: where
/// Edge is missing, one opens to say where the app is and to stop it, as the
/// console of `glyph --serve` does.
fn console_window(url: &str) -> Option<Window> {
    let line = format!(
        "title Glyph & echo Glyph is running at {url} - close this window to stop it & pause >nul"
    );
    let child = Command::new("cmd").args(["/c", &line]).spawn().ok()?;
    Some(Window { child, lock: None })
}

/// An engine of this app already holds the port: it answers a request, and a
/// program that holds the port and never answers is not waited on.
fn already_serving(port: u16) -> bool {
    let Ok(mut s) = TcpStream::connect(("127.0.0.1", port)) else {
        return false;
    };
    let _ = s.set_read_timeout(Some(std::time::Duration::from_secs(5)));
    let q = r#"{"call":"freeVars","raw":"x"}"#;
    let req = format!(
        "POST /engine HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{q}",
        q.len()
    );
    let mut got = String::new();
    s.write_all(req.as_bytes()).is_ok()
        && s.read_to_string(&mut got).is_ok()
        && got.contains("\"ok\"")
}

pub fn serve(port: u16, open: bool, orders: Option<&str>) -> i32 {
    let opened = match Folder::new(orders) {
        Ok(o) => Arc::new(o),
        Err(e) => {
            eprintln!("--orders: {e}");
            return 2;
        }
    };
    let ctx = match machine_context() {
        Ok(c) => Arc::new(c),
        Err(e) => {
            eprintln!("the stores of this machine do not read: {e}");
            return 1;
        }
    };
    let listener = match TcpListener::bind(("127.0.0.1", port)) {
        Ok(l) => l,
        Err(_) if port != 0 && already_serving(port) => {
            if open {
                show(&format!("http://127.0.0.1:{port}{ENTRY}"));
            }
            println!("Glyph is already running at http://127.0.0.1:{port}/");
            return 0;
        }
        Err(e) => {
            eprintln!("port {port}: {e}");
            return 1;
        }
    };
    let bound = listener.local_addr().map(|a| a.port()).unwrap_or(port);
    let url = format!("http://127.0.0.1:{bound}/");
    let window = if open {
        show(&format!("http://127.0.0.1:{bound}{ENTRY}"))
    } else {
        None
    };
    let closing = if window.is_some() {
        "close its window"
    } else {
        "close this window"
    };
    println!("Glyph is running at {url} — {closing} to stop it");
    let _ = std::io::stdout().flush();
    let stops_the_engine = window.or_else(|| {
        if open && (is_installed_copy() || std::env::var_os(DETACHED).is_some()) {
            console_window(&url)
        } else {
            None
        }
    });
    if let Some(Window { mut child, lock }) = stops_the_engine {
        std::thread::spawn(move || {
            let _ = child.wait();
            /* Edge hands a launch to the browser already on the profile and ends at once */
            while lock.as_ref().is_some_and(|l| l.exists()) {
                std::thread::sleep(std::time::Duration::from_millis(250));
            }
            std::process::exit(0);
        });
    }
    for stream in listener.incoming().flatten() {
        let ctx = Arc::clone(&ctx);
        let opened = Arc::clone(&opened);
        /* a browser holds up to six connections to one origin; each thread
        gets the main thread's stack, which the engine runs on */
        let _ = std::thread::Builder::new()
            .stack_size(8 << 20)
            .spawn(move || connection(stream, ctx, opened, bound));
    }
    0
}

/* ---------------------------------------------------------------- *
 * the installer
 * ---------------------------------------------------------------- */

pub struct Places {
    pub dir: PathBuf,
    pub exe: PathBuf,
    /// The window, `glyph-shell`, beside the installed copy (EMS-004 ORD-0003).
    pub shell: PathBuf,
    pub icon: PathBuf,
    pub shortcut: Option<PathBuf>,
    pub stores: PathBuf,
    /// The window's Edge profile, where the page keeps what it keeps in the browser's storage.
    pub profile: PathBuf,
}

pub fn places() -> Result<Places, String> {
    let local = env_dir("LOCALAPPDATA").ok_or("LOCALAPPDATA is not set")?;
    let dir = local.join("Programs").join("Glyph");
    let shortcut = env_dir("APPDATA").map(|a| {
        a.join("Microsoft")
            .join("Windows")
            .join("Start Menu")
            .join("Programs")
            .join("Glyph.lnk")
    });
    Ok(Places {
        exe: dir.join("glyph.exe"),
        shell: dir.join("glyph-shell.exe"),
        icon: dir.join("glyph.ico"),
        shortcut,
        stores: stores_dir().ok_or("APPDATA is not set")?,
        profile: local.join("Glyph").join("window"),
        dir,
    })
}

const UNINSTALL_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Glyph";

fn ps_quote(p: &Path) -> String {
    format!("'{}'", p.display().to_string().replace('\'', "''"))
}

/// A console program the app runs for itself: started from the installed copy,
/// which has no console, it would put one of its own on the screen.
fn hidden(cmd: &mut Command) -> &mut Command {
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(cmd, 0x0800_0000); // CREATE_NO_WINDOW
    cmd
}

fn run_quiet(cmd: &mut Command) -> Result<(), String> {
    let out = hidden(cmd).output().map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
    }
}

/// The installed copy: the binary marked as a Windows program, the byte
/// `editbin /subsystem:windows` writes, the optional header's subsystem field.
fn windowed(mut exe: Vec<u8>) -> Result<Vec<u8>, String> {
    let at = exe
        .get(0x3c..0x40)
        .and_then(|b| b.try_into().ok())
        .map(|b| u32::from_le_bytes(b) as usize + 0x5c);
    match at.and_then(|at| exe.get_mut(at)) {
        Some(field) if matches!(*field, 2 | 3) => *field = 2,
        _ => return Err("this binary has no subsystem field to mark".to_string()),
    }
    Ok(exe)
}

pub fn is_installed_copy() -> bool {
    match (std::env::current_exe(), places()) {
        (Ok(me), Ok(p)) => same_file(&me, &p.exe),
        _ => false,
    }
}

fn same_file(a: &Path, b: &Path) -> bool {
    match (a.canonicalize(), b.canonicalize()) {
        (Ok(x), Ok(y)) => x == y,
        _ => false,
    }
}

pub fn install(register: bool) -> Result<Places, String> {
    let p = places()?;
    std::fs::create_dir_all(&p.dir).map_err(|e| format!("{}: {e}", p.dir.display()))?;
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    if !same_file(&me, &p.exe) {
        let bytes = std::fs::read(&me).map_err(|e| format!("{}: {e}", me.display()))?;
        std::fs::write(&p.exe, windowed(bytes)?)
            .map_err(|e| format!("{}: {e}", p.exe.display()))?;
    }
    if let Some(sh) = shell()
        && !same_file(&sh, &p.shell)
    {
        std::fs::copy(&sh, &p.shell).map_err(|e| format!("{}: {e}", p.shell.display()))?;
    }
    let icon = PAGE
        .iter()
        .find(|(n, _)| n.ends_with("favicon.ico"))
        .map(|(_, b)| *b)
        .unwrap_or_default();
    std::fs::write(&p.icon, icon).map_err(|e| format!("{}: {e}", p.icon.display()))?;
    std::fs::create_dir_all(&p.stores).map_err(|e| format!("{}: {e}", p.stores.display()))?;
    for (name, text) in SEED {
        let f = p.stores.join(name);
        if !f.exists() {
            std::fs::write(&f, text).map_err(|e| format!("{}: {e}", f.display()))?;
        }
    }
    if let Some(lnk) = &p.shortcut {
        if let Some(parent) = lnk.parent() {
            std::fs::create_dir_all(parent).map_err(|e| format!("{}: {e}", parent.display()))?;
        }
        let script = format!(
            "$s = (New-Object -ComObject WScript.Shell).CreateShortcut({}); $s.TargetPath = {}; $s.Arguments = '--serve'; \
             $s.WorkingDirectory = {}; $s.IconLocation = {}; $s.Description = 'Glyph'; $s.Save()",
            ps_quote(lnk),
            ps_quote(&p.exe),
            ps_quote(&p.dir),
            ps_quote(&p.icon)
        );
        run_quiet(Command::new("powershell").args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            &script,
        ]))
        .map_err(|e| format!("the Start-menu shortcut: {e}"))?;
    }
    if register {
        let exe = p.exe.display().to_string();
        let uninstall = format!("\"{exe}\" --uninstall");
        for (name, data) in [
            ("DisplayName", "Glyph"),
            ("DisplayVersion", glyph_version::VERSION),
            ("Publisher", "Glyph"),
            ("InstallLocation", &p.dir.display().to_string()),
            ("DisplayIcon", &p.icon.display().to_string()),
            ("UninstallString", &uninstall),
        ] {
            run_quiet(Command::new("reg").args([
                "add",
                UNINSTALL_KEY,
                "/v",
                name,
                "/t",
                "REG_SZ",
                "/d",
                data,
                "/f",
            ]))
            .map_err(|e| format!("the uninstall entry: {e}"))?;
        }
        for name in ["NoModify", "NoRepair"] {
            run_quiet(Command::new("reg").args([
                "add",
                UNINSTALL_KEY,
                "/v",
                name,
                "/t",
                "REG_DWORD",
                "/d",
                "1",
                "/f",
            ]))
            .map_err(|e| format!("the uninstall entry: {e}"))?;
        }
    }
    Ok(p)
}

pub fn uninstall(register: bool) -> Result<Places, String> {
    let p = places()?;
    if let Some(lnk) = &p.shortcut
        && lnk.exists()
    {
        std::fs::remove_file(lnk).map_err(|e| format!("{}: {e}", lnk.display()))?;
    }
    if register {
        let _ = run_quiet(Command::new("reg").args(["delete", UNINSTALL_KEY, "/f"]));
    }
    if p.icon.exists() {
        std::fs::remove_file(&p.icon).map_err(|e| format!("{}: {e}", p.icon.display()))?;
    }
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    if same_file(&me, &p.exe) {
        /* a running binary cannot remove itself: a shell does it once this one has ended */
        let line = format!(
            "ping -n 3 127.0.0.1 >nul & del /f /q \"{}\" \"{}\" & rmdir \"{}\"",
            p.exe.display(),
            p.shell.display(),
            p.dir.display()
        );
        hidden(Command::new("cmd").args(["/c", &line]))
            .spawn()
            .map_err(|e| e.to_string())?;
    } else {
        for f in [&p.exe, &p.shell] {
            if f.exists() {
                std::fs::remove_file(f).map_err(|e| format!("{}: {e}", f.display()))?;
            }
        }
        let _ = std::fs::remove_dir(&p.dir);
    }
    Ok(p)
}

/// The app's flags, when the command line opens with one; `None` hands the
/// command line to the CLI of `glyph-cli.js` unchanged.
pub fn route(argv: &[String]) -> Option<i32> {
    if !matches!(
        argv.first().map(String::as_str),
        Some("--serve" | "--install" | "--uninstall" | "--lsp")
    ) {
        return None;
    }
    let has = |f: &str| argv.iter().any(|a| a == f);
    /* the language server on stdio, for an editor (EMS-004 ORD-0007, PS-8 c) */
    if has("--lsp") {
        let (mut from, mut to) = (std::io::stdin().lock(), std::io::stdout().lock());
        return Some(glyph_lsp::serve(&mut from, &mut to).unwrap_or_else(|e| {
            eprintln!("the language server stopped: {e}");
            1
        }));
    }
    let open = !has("--no-open");
    let register = !has("--no-register");
    if has("--install") {
        return Some(match install(register) {
            Ok(p) => {
                println!(
                    "Glyph is installed in {}, and its stores are in {}",
                    p.dir.display(),
                    p.stores.display()
                );
                0
            }
            Err(e) => {
                eprintln!("the install stopped: {e}");
                1
            }
        });
    }
    if has("--uninstall") {
        return Some(match uninstall(register) {
            Ok(p) => {
                println!(
                    "Glyph is removed; the stores stay in {} and the window's profile in {}, and they are yours",
                    p.stores.display(),
                    p.profile.display()
                );
                0
            }
            Err(e) => {
                eprintln!("the uninstall stopped: {e}");
                1
            }
        });
    }
    if has("--serve") {
        let port = match argv
            .iter()
            .position(|a| a == "--port")
            .map(|i| argv.get(i + 1))
        {
            None => PORT,
            Some(Some(n)) => match n.parse() {
                Ok(n) => n,
                Err(_) => {
                    eprintln!("--port takes a number, not {n}");
                    return Some(2);
                }
            },
            Some(None) => {
                eprintln!("--port without a number");
                return Some(2);
            }
        };
        let orders = match argv.iter().position(|a| a == "--orders") {
            None => None,
            Some(i) => match argv.get(i + 1) {
                Some(d) => Some(d.as_str()),
                None => {
                    eprintln!("--orders without a folder");
                    return Some(2);
                }
            },
        };
        if hands_over(
            open,
            cfg!(windows),
            std::io::IsTerminal::is_terminal(&std::io::stdout()),
            std::env::var_os(DETACHED).is_some(),
            is_installed_copy(),
        ) {
            return Some(detach(argv));
        }
        return Some(serve(port, open, orders));
    }
    None
}

/// Set on the copy `detach` starts, so it serves and never hands over again.
const DETACHED: &str = "GLYPH_DETACHED";

/// `glyph --serve` typed in a terminal on Windows hands over to a copy of
/// itself with no console, and ends, so no terminal stays open beside the
/// Explorer (the Regent, 2026-12-17). It stays in the terminal where its
/// output goes to another program, with `--no-open`, in the installed copy,
/// which has no console, and in the copy it started.
pub fn hands_over(
    open: bool,
    windows: bool,
    stdout_terminal: bool,
    detached: bool,
    installed: bool,
) -> bool {
    open && windows && stdout_terminal && !detached && !installed
}

/// The copy with no console: the same command line, `DETACHED_PROCESS`, no
/// handle of this terminal; the console of `console_window` stands in for
/// it where no window can open.
fn detach(argv: &[String]) -> i32 {
    let me = match std::env::current_exe() {
        Ok(me) => me,
        Err(e) => {
            eprintln!("this binary does not find itself: {e}");
            return 1;
        }
    };
    let mut cmd = Command::new(me);
    cmd.args(argv)
        .env(DETACHED, "1")
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut cmd, 0x0000_0008); // DETACHED_PROCESS
    match cmd.spawn() {
        Ok(_) => {
            println!(
                "Glyph opens in its own window; this terminal is free — close the window to stop it"
            );
            0
        }
        Err(e) => {
            eprintln!("the copy with no console did not start: {e}");
            1
        }
    }
}

/// A double-click: the installed copy serves; any other copy installs and hands
/// over to it, and ends, its console with it.
pub fn double_click() -> i32 {
    if is_installed_copy() {
        return serve(PORT, true, None);
    }
    match install(true) {
        Ok(p) => {
            println!(
                "Glyph is installed in {}; the Start menu opens it from now on",
                p.dir.display()
            );
            match Command::new(&p.exe).arg("--serve").spawn() {
                Ok(_) => 0,
                Err(e) => {
                    eprintln!("{}: {e}", p.exe.display());
                    1
                }
            }
        }
        Err(e) => {
            eprintln!("the install stopped: {e}");
            1
        }
    }
}

#[cfg(test)]
mod no_console {
    use super::hands_over;

    /// The terminal of `glyph --serve` on Windows is handed over and freed;
    /// every other launch keeps its own (open, windows, terminal, detached,
    /// installed).
    #[test]
    fn only_a_serve_typed_in_a_windows_terminal_hands_over() {
        assert!(hands_over(true, true, true, false, false));
        for (open, windows, terminal, detached, installed) in [
            (false, true, true, false, false), // --no-open
            (true, false, true, false, false), // not Windows: the console is the app's
            (true, true, false, false, false), // the output goes to another program
            (true, true, true, true, false),   // the copy detach started
            (true, true, true, false, true),   // the installed copy has no console
        ] {
            assert!(
                !hands_over(open, windows, terminal, detached, installed),
                "{open} {windows} {terminal} {detached} {installed}"
            );
        }
    }
}
