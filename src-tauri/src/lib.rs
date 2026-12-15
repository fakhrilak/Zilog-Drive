mod webdav;

use chrono::{DateTime, Local};
use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::UNIX_EPOCH;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::Mutex;
use walkdir::WalkDir;
use webdav::{FileEntry, WebDavClient};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct WebDavServer {
    pub id: String,
    pub name: String,
    pub url: String,
    pub username: String,
    pub password: String,
    pub allow_insecure_tls: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct SyncProfile {
    pub id: String,
    pub name: String,
    pub server_id: String,
    pub local_dir: String,
    pub remote_subpath: String,
    pub enabled: bool,
    pub delete_remote: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct AppConfig {
    pub auto_sync: bool,
    pub exclude_macos_junk: bool,
    pub servers: Vec<WebDavServer>,
    pub profiles: Vec<SyncProfile>,
}

impl Default for AppConfig {
    fn default() -> Self {
        let default_server_id = "srv-zilog-cloud".to_string();
        Self {
            auto_sync: true,
            exclude_macos_junk: true,
            servers: vec![WebDavServer {
                id: default_server_id.clone(),
                name: "zilog-cloud".into(),
                url: "https://zilog-cloud.zilog.zil/dav".into(),
                username: "admin".into(),
                password: "".into(),
                allow_insecure_tls: false,
            }],
            profiles: vec![SyncProfile {
                id: "prof-my-docs".into(),
                name: "MY-DOCUMENTS".into(),
                server_id: default_server_id,
                local_dir: "/Users/fakhrilak/Library/Mobile Documents/com~apple~CloudDocs/MY-DOCUMENTS".into(),
                remote_subpath: "RISET".into(),
                enabled: true,
                delete_remote: false,
            }],
        }
    }
}

#[derive(Serialize, Clone)]
pub struct LocalShortcuts {
    pub home: String,
    pub icloud_drive: String,
    pub my_documents: String,
    pub desktop: String,
    pub documents: String,
    pub downloads: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
struct FileMeta {
    size: u64,
    mtime: u64,
}

#[derive(Serialize, Clone)]
struct ActivityEvent {
    time: String,
    kind: String,
    message: String,
}

struct SharedState {
    config: Mutex<AppConfig>,
    manifest: Mutex<HashMap<String, FileMeta>>,
    watchers: Mutex<Vec<RecommendedWatcher>>,
    is_syncing: Mutex<bool>,
}

fn app_data_dir() -> PathBuf {
    let home = std::env::var("HOME").unwrap_or_else(|_| ".".into());
    PathBuf::from(home).join(".config/zilog-drive")
}

fn load_config() -> AppConfig {
    let path = app_data_dir().join("config.json");
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_config_disk(cfg: &AppConfig) {
    let dir = app_data_dir();
    let _ = fs::create_dir_all(&dir);
    if let Ok(json) = serde_json::to_string_pretty(cfg) {
        let _ = fs::write(dir.join("config.json"), json);
    }
}

fn load_manifest() -> HashMap<String, FileMeta> {
    let path = app_data_dir().join("manifest.json");
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_manifest_disk(map: &HashMap<String, FileMeta>) {
    let dir = app_data_dir();
    let _ = fs::create_dir_all(&dir);
    if let Ok(json) = serde_json::to_string(map) {
        let _ = fs::write(dir.join("manifest.json"), json);
    }
}

fn emit_log(app: &AppHandle, kind: &str, msg: impl Into<String>) {
    let payload = ActivityEvent {
        time: Local::now().format("%H:%M:%S").to_string(),
        kind: kind.to_string(),
        message: msg.into(),
    };
    let _ = app.emit("sync-activity", payload);
}

fn is_ignored(rel_path: &str, exclude_junk: bool) -> bool {
    if !exclude_junk { return false; }
    for part in rel_path.split('/') {
        if part == ".DS_Store" || part.starts_with("._") || part == ".Spotlight-V100"
            || part == ".Trashes" || part.ends_with(".icloud") { return true; }
    }
    false
}

fn file_meta(path: &Path) -> Option<FileMeta> {
    let m = fs::metadata(path).ok()?;
    let mtime = m.modified().ok()?.duration_since(UNIX_EPOCH).ok()?.as_secs();
    Some(FileMeta { size: m.len(), mtime })
}

fn join_remote(subpath: &str, rel: &str) -> String {
    let sub = subpath.trim_matches('/');
    let r = rel.trim_matches('/');
    match (sub.is_empty(), r.is_empty()) {
        (true, _) => r.to_string(),
        (false, true) => sub.to_string(),
        (false, false) => format!("{sub}/{r}"),
    }
}

fn find_server<'a>(cfg: &'a AppConfig, server_id: &str) -> Option<&'a WebDavServer> {
    cfg.servers.iter().find(|s| s.id == server_id).or_else(|| cfg.servers.first())
}

/* ---------- helper: recursive copy untuk folder lokal ---------- */
fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("{e}"))?;
    for entry in fs::read_dir(src).map_err(|e| format!("{e}"))? {
        let entry = entry.map_err(|e| format!("{e}"))?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path).map_err(|e| format!("Copy failed: {e}"))?;
        }
    }
    Ok(())
}

async fn sync_single_profile(
    app: &AppHandle, dav: &WebDavClient, profile: &SyncProfile,
    exclude_junk: bool, manifest: &mut HashMap<String, FileMeta>,
) -> Result<(), String> {
    let root = PathBuf::from(&profile.local_dir);
    if !root.exists() {
        return Err(format!("[{}] Local folder not found: {}", profile.name, profile.local_dir));
    }
    let mut seen_keys = HashSet::new();
    let mut created_dirs = HashSet::new();
    let key_prefix = format!("{}::", profile.id);
    emit_log(app, "info", format!("[{}] Scanning {}", profile.name, profile.local_dir));

    for entry in WalkDir::new(&root).into_iter().filter_map(Result::ok) {
        if !entry.file_type().is_file() { continue; }
        let rel = match entry.path().strip_prefix(&root) {
            Ok(p) => p.to_string_lossy().replace('\\', "/"),
            Err(_) => continue,
        };
        if is_ignored(&rel, exclude_junk) { continue; }
        let manifest_key = format!("{key_prefix}{rel}");
        seen_keys.insert(manifest_key.clone());
        let Some(meta) = file_meta(entry.path()) else { continue };
        if manifest.get(&manifest_key) == Some(&meta) { continue; }
        let remote_rel = join_remote(&profile.remote_subpath, &rel);
        if let Some(parent) = Path::new(&remote_rel).parent().and_then(|p| p.to_str()) {
            if !parent.is_empty() { dav.ensure_dir(parent, &mut created_dirs).await?; }
        }
        match dav.upload_file(entry.path(), &remote_rel).await {
            Ok(_) => {
                manifest.insert(manifest_key, meta);
                emit_log(app, "upload", format!("[{}] Uploaded: {remote_rel}", profile.name));
            }
            Err(e) => emit_log(app, "error", format!("[{}] {e}", profile.name)),
        }
    }

    if profile.delete_remote {
        let deleted_keys: Vec<String> = manifest
            .keys().filter(|k| k.starts_with(&key_prefix) && !seen_keys.contains(*k)).cloned().collect();
        for k in deleted_keys {
            let rel = k.strip_prefix(&key_prefix).unwrap_or("");
            let remote_rel = join_remote(&profile.remote_subpath, rel);
            match dav.delete_path(&remote_rel).await {
                Ok(_) => {
                    manifest.remove(&k);
                    emit_log(app, "delete", format!("[{}] Deleted on WebDAV: {remote_rel}", profile.name));
                }
                Err(e) => emit_log(app, "error", format!("[{}] {e}", profile.name)),
            }
        }
    }
    Ok(())
}

async fn run_full_sync(app: AppHandle, state: Arc<SharedState>, profile_id: Option<String>) -> Result<(), String> {
    {
        let mut syncing = state.is_syncing.lock().await;
        if *syncing { return Ok(()); }
        *syncing = true;
    }
    let _ = app.emit("sync-status", "syncing");
    let cfg = state.config.lock().await.clone();
    let result = async {
        let mut manifest = state.manifest.lock().await.clone();
        for profile in &cfg.profiles {
            if let Some(ref target_id) = profile_id {
                if &profile.id != target_id { continue; }
            } else if !profile.enabled { continue; }
            let Some(srv) = find_server(&cfg, &profile.server_id) else {
                emit_log(&app, "error", format!("[{}] No WebDAV server configured", profile.name));
                continue;
            };
            let dav = match WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls) {
                Ok(c) => c,
                Err(e) => { emit_log(&app, "error", e); continue; }
            };
            if let Err(e) = sync_single_profile(&app, &dav, profile, cfg.exclude_macos_junk, &mut manifest).await {
                emit_log(&app, "error", e);
            }
        }
        save_manifest_disk(&manifest);
        *state.manifest.lock().await = manifest;
        emit_log(&app, "info", "Sync completed.");
        Ok(())
    }.await;
    *state.is_syncing.lock().await = false;
    let status = if cfg.auto_sync { "watching" } else { "idle" };
    let _ = app.emit("sync-status", status);
    result
}

async fn restart_watchers(app: AppHandle, state: Arc<SharedState>) -> Result<(), String> {
    state.watchers.lock().await.clear();
    let cfg = state.config.lock().await.clone();
    if !cfg.auto_sync { let _ = app.emit("sync-status", "idle"); return Ok(()); }
    let mut active_watchers = Vec::new();
    for profile in cfg.profiles.iter().filter(|p| p.enabled) {
        let root = PathBuf::from(&profile.local_dir);
        if !root.exists() {
            emit_log(&app, "error", format!("[{}] Local folder not found: {}", profile.name, profile.local_dir));
            continue;
        }
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<notify::Event>();
        let Ok(mut watcher) = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
            if let Ok(event) = res { let _ = tx.send(event); }
        }) else { continue; };
        if watcher.watch(&root, RecursiveMode::Recursive).is_err() { continue; }
        active_watchers.push(watcher);
        let app_clone = app.clone();
        let state_clone = Arc::clone(&state);
        let prof = profile.clone();
        tauri::async_runtime::spawn(async move {
            while let Some(event) = rx.recv().await {
                let cfg = state_clone.config.lock().await.clone();
                if !cfg.auto_sync { break; }
                let Some(srv) = find_server(&cfg, &prof.server_id) else { continue };
                let Ok(dav) = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls) else { continue };
                let root = PathBuf::from(&prof.local_dir);
                let mut created_dirs = HashSet::new();
                for path in event.paths {
                    let Ok(rel_p) = path.strip_prefix(&root) else { continue };
                    let rel = rel_p.to_string_lossy().replace('\\', "/");
                    if rel.is_empty() || is_ignored(&rel, cfg.exclude_macos_junk) { continue; }
                    let remote_rel = join_remote(&prof.remote_subpath, &rel);
                    let manifest_key = format!("{}::{rel}", prof.id);
                    match event.kind {
                        EventKind::Create(_) | EventKind::Modify(_) => {
                            if path.is_file() {
                                if let Some(parent) = Path::new(&remote_rel).parent().and_then(|p| p.to_str()) {
                                    let _ = dav.ensure_dir(parent, &mut created_dirs).await;
                                }
                                if dav.upload_file(&path, &remote_rel).await.is_ok() {
                                    if let Some(meta) = file_meta(&path) {
                                        let mut m = state_clone.manifest.lock().await;
                                        m.insert(manifest_key, meta);
                                        save_manifest_disk(&m);
                                    }
                                    emit_log(&app_clone, "upload", format!("[{}] Auto-uploaded: {remote_rel}", prof.name));
                                }
                            }
                        }
                        EventKind::Remove(_) => {
                            if prof.delete_remote && dav.delete_path(&remote_rel).await.is_ok() {
                                let mut m = state_clone.manifest.lock().await;
                                m.remove(&manifest_key);
                                save_manifest_disk(&m);
                                emit_log(&app_clone, "delete", format!("[{}] Auto-deleted: {remote_rel}", prof.name));
                            }
                        }
                        _ => {}
                    }
                }
            }
        });
    }
    *state.watchers.lock().await = active_watchers;
    let _ = app.emit("sync-status", "watching");
    emit_log(&app, "info", format!("Auto-sync active for {} profile(s)", cfg.profiles.iter().filter(|p| p.enabled).count()));
    Ok(())
}

/* ========== COMMANDS ========== */

#[tauri::command]
async fn get_config(state: State<'_, Arc<SharedState>>) -> Result<AppConfig, String> {
    Ok(state.config.lock().await.clone())
}

#[tauri::command]
async fn save_config(app: AppHandle, state: State<'_, Arc<SharedState>>, config: AppConfig) -> Result<(), String> {
    save_config_disk(&config);
    *state.config.lock().await = config;
    restart_watchers(app, Arc::clone(state.inner())).await?;
    Ok(())
}

#[tauri::command]
async fn trigger_sync(app: AppHandle, state: State<'_, Arc<SharedState>>, profile_id: Option<String>) -> Result<(), String> {
    run_full_sync(app, Arc::clone(state.inner()), profile_id).await
}

#[tauri::command]
fn get_local_shortcuts() -> LocalShortcuts {
    let home = std::env::var("HOME").unwrap_or_else(|_| "/Users/fakhrilak".into());
    let icloud = format!("{home}/Library/Mobile Documents/com~apple~CloudDocs");
    LocalShortcuts {
        my_documents: format!("{icloud}/MY-DOCUMENTS"),
        icloud_drive: icloud,
        desktop: format!("{home}/Desktop"),
        documents: format!("{home}/Documents"),
        downloads: format!("{home}/Downloads"),
        home,
    }
}

#[tauri::command]
fn list_local_dir(dir_path: String, show_hidden: bool) -> Result<Vec<FileEntry>, String> {
    let target = PathBuf::from(&dir_path);
    if !target.exists() { return Err(format!("Path does not exist: {dir_path}")); }
    let read_dir = fs::read_dir(&target).map_err(|e| format!("Failed to read directory: {e}"))?;
    let mut entries = Vec::new();
    for entry in read_dir.flatten() {
        let raw_name = entry.file_name().to_string_lossy().to_string();
        if !show_hidden && raw_name.starts_with('.') && !raw_name.ends_with(".icloud") { continue; }
        let path_buf = entry.path();
        let is_icloud_stub = raw_name.starts_with('.') && raw_name.ends_with(".icloud");
        let display_name = if is_icloud_stub {
            raw_name.trim_start_matches('.').trim_end_matches(".icloud").to_string()
        } else { raw_name };
        let meta = fs::metadata(&path_buf).ok();
        let is_dir = meta.as_ref().map(|m| m.is_dir()).unwrap_or(false);
        let size = if is_dir { 0 } else { meta.as_ref().map(|m| m.len()).unwrap_or(0) };
        let modified = meta.and_then(|m| m.modified().ok())
            .map(|t| { let dt: DateTime<Local> = t.into(); dt.format("%d %b %Y at %H:%M").to_string() })
            .unwrap_or_else(|| "-".into());
        entries.push(FileEntry { name: display_name, path: path_buf.to_string_lossy().to_string(), is_dir, size, modified, is_icloud_stub });
    }
    entries.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    Ok(entries)
}

#[tauri::command]
fn create_local_dir(dir_path: String) -> Result<(), String> {
    fs::create_dir_all(&dir_path).map_err(|e| format!("Failed to create folder: {e}"))
}

#[tauri::command]
fn delete_local_item(item_path: String) -> Result<(), String> {
    let p = PathBuf::from(&item_path);
    if p.is_dir() { fs::remove_dir_all(&p).map_err(|e| format!("Failed to delete folder: {e}")) }
    else { fs::remove_file(&p).map_err(|e| format!("Failed to delete file: {e}")) }
}

/* ---- NEW: copy file/folder lokal ke folder lokal lain ---- */
#[tauri::command]
fn copy_local_items(src_paths: Vec<String>, dest_dir: String) -> Result<(), String> {
    let dest = PathBuf::from(&dest_dir);
    if !dest.exists() { return Err("Destination does not exist".into()); }
    for src in src_paths {
        let s = PathBuf::from(&src);
        if !s.exists() { continue; }
        let name = s.file_name().ok_or("Invalid path")?;
        let target = dest.join(name);
        if s.is_dir() { copy_dir_recursive(&s, &target)?; }
        else { fs::copy(&s, &target).map_err(|e| format!("Copy failed: {e}"))?; }
    }
    Ok(())
}

/* ---- NEW: download file dari remote ke folder lokal ---- */
#[tauri::command]
async fn download_remote_items(
    state: State<'_, Arc<SharedState>>,
    server_id: String,
    remote_paths: Vec<String>,
    dest_local_dir: String,
) -> Result<(), String> {
    let cfg = state.config.lock().await.clone();
    let srv = find_server(&cfg, &server_id).ok_or("Server not found")?;
    let dav = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls)?;
    let dest = PathBuf::from(&dest_local_dir);
    if !dest.exists() { return Err("Destination does not exist".into()); }
    for rp in remote_paths {
        let name = Path::new(&rp).file_name().ok_or("Invalid path")?;
        let target = dest.join(name);
        dav.download_file(&rp, &target).await
            .map_err(|e| format!("Download '{rp}' failed: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn list_remote_dir(state: State<'_, Arc<SharedState>>, server_id: String, rel_path: String) -> Result<Vec<FileEntry>, String> {
    let cfg = state.config.lock().await.clone();
    let srv = find_server(&cfg, &server_id).ok_or_else(|| "Server not found".to_string())?;
    let dav = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls)?;
    dav.list_dir(&rel_path).await
}

#[tauri::command]
async fn create_remote_dir(state: State<'_, Arc<SharedState>>, server_id: String, rel_path: String) -> Result<(), String> {
    let cfg = state.config.lock().await.clone();
    let srv = find_server(&cfg, &server_id).ok_or_else(|| "Server not found".to_string())?;
    let dav = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls)?;
    let mut cache = HashSet::new();
    dav.ensure_dir(&rel_path, &mut cache).await
}

#[tauri::command]
async fn delete_remote_item(state: State<'_, Arc<SharedState>>, server_id: String, rel_path: String) -> Result<(), String> {
    let cfg = state.config.lock().await.clone();
    let srv = find_server(&cfg, &server_id).ok_or_else(|| "Server not found".to_string())?;
    let dav = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls)?;
    dav.delete_path(&rel_path).await
}

#[tauri::command]
async fn upload_dropped_paths(
    app: AppHandle, state: State<'_, Arc<SharedState>>,
    server_id: String, local_paths: Vec<String>, target_remote_dir: String,
) -> Result<usize, String> {
    let cfg = state.config.lock().await.clone();
    let srv = find_server(&cfg, &server_id).ok_or_else(|| "Server not found".to_string())?;
    let dav = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls)?;
    let mut created_dirs = HashSet::new();
    let mut uploaded_count = 0usize;
    for raw_path in local_paths {
        let src = PathBuf::from(&raw_path);
        if !src.exists() { continue; }
        let Some(base_name) = src.file_name().and_then(|n| n.to_str()) else { continue };
        if src.is_file() {
            let remote_rel = join_remote(&target_remote_dir, base_name);
            if !target_remote_dir.is_empty() { dav.ensure_dir(&target_remote_dir, &mut created_dirs).await?; }
            dav.upload_file(&src, &remote_rel).await?;
            uploaded_count += 1;
            emit_log(&app, "upload", format!("[{}] Drop uploaded: {remote_rel}", srv.name));
        } else if src.is_dir() {
            for entry in WalkDir::new(&src).into_iter().filter_map(Result::ok) {
                if !entry.file_type().is_file() { continue; }
                let Ok(sub_rel) = entry.path().strip_prefix(&src) else { continue };
                let sub_str = sub_rel.to_string_lossy().replace('\\', "/");
                if is_ignored(&sub_str, cfg.exclude_macos_junk) { continue; }
                let combined_rel = format!("{base_name}/{sub_str}");
                let remote_rel = join_remote(&target_remote_dir, &combined_rel);
                if let Some(parent) = Path::new(&remote_rel).parent().and_then(|p| p.to_str()) {
                    if !parent.is_empty() { dav.ensure_dir(parent, &mut created_dirs).await?; }
                }
                dav.upload_file(entry.path(), &remote_rel).await?;
                uploaded_count += 1;
                emit_log(&app, "upload", format!("[{}] Drop uploaded: {remote_rel}", srv.name));
            }
        }
    }
    Ok(uploaded_count)
}

fn open_with_default(path: &Path) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    let mut cmd = std::process::Command::new("open");
    #[cfg(target_os = "windows")]
    let mut cmd = { let mut c = std::process::Command::new("cmd"); c.args(["/C", "start", ""]); c };
    #[cfg(all(unix, not(target_os = "macos")))]
    let mut cmd = std::process::Command::new("xdg-open");
    cmd.arg(path).spawn().map(|_| ()).map_err(|e| format!("Failed to open: {e}"))
}

#[tauri::command]
fn open_local_path(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !p.exists() { return Err(format!("Path does not exist: {path}")); }
    open_with_default(&p)
}

#[tauri::command]
async fn open_remote_path(
    state: State<'_, Arc<SharedState>>, server_id: String, rel_path: String,
) -> Result<(), String> {
    if rel_path.split('/').any(|s| s == "..") { return Err("Invalid path".into()); }
    let cfg = state.config.lock().await.clone();
    let srv = find_server(&cfg, &server_id).ok_or_else(|| "Server not found".to_string())?;
    let dav = WebDavClient::new(&srv.url, &srv.username, &srv.password, srv.allow_insecure_tls)?;
    let dest = std::env::temp_dir().join("zilog-drive-open").join(&server_id).join(rel_path.trim_matches('/'));
    dav.download_file(&rel_path, &dest).await?;
    open_with_default(&dest)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shared = Arc::new(SharedState {
        config: Mutex::new(load_config()),
        manifest: Mutex::new(load_manifest()),
        watchers: Mutex::new(Vec::new()),
        is_syncing: Mutex::new(false),
    });
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Arc::clone(&shared))
        .setup(move |app| {
            let show_i = MenuItem::with_id(app, "show", "Open Zilog-Drive", true, None::<&str>)?;
            let sync_i = MenuItem::with_id(app, "sync", "Sync All Profiles", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &sync_i, &quit_i])?;
            let state_tray = Arc::clone(&shared);
            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => { if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); } }
                    "sync" => { let a = app.clone(); let s = Arc::clone(&state_tray); tauri::async_runtime::spawn(async move { let _ = run_full_sync(a, s, None).await; }); }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, .. } = event {
                        if let Some(w) = tray.app_handle().get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); }
                    }
                })
                .build(app)?;
            let app_handle = app.handle().clone();
            let state_init = Arc::clone(&shared);
            tauri::async_runtime::spawn(async move { let _ = restart_watchers(app_handle, state_init).await; });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_config, save_config, trigger_sync, get_local_shortcuts,
            list_local_dir, create_local_dir, delete_local_item,
            list_remote_dir, create_remote_dir, delete_remote_item,
            upload_dropped_paths,
            open_local_path, open_remote_path,   // ← fix warning: sekarang registered
            copy_local_items,                      // ← NEW: copy lokal→lokal
            download_remote_items,                 // ← NEW: download remote→lokal
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}