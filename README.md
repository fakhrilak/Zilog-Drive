# Zilog-Drive

A native-feeling, macOS Finder-inspired desktop file manager and multi-server WebDAV sync client built with **Tauri v2**, **Rust**, **React**, **TypeScript**, and **Tailwind CSS**.

Designed for fast local filesystem navigation, iCloud Drive browsing, and seamless one-way/mirror directory synchronization to self-hosted WebDAV servers (such as `immich-rs` or private cloud endpoints).

---

## Key Features

- **macOS Finder-Style Interface**
  - Translucent HUD window aesthetic (`macOSPrivateApi` / `hudWindow` vibrancy) with multi-tab navigation, back/forward history stack, and interactive breadcrumbs.
  - **List View** (with expandable inline folder trees and sortable columns) and **Icons View** with file extension badges.
  - Real-time search filter, hidden files toggle, and recent locations history.
- **Full File Operations & Selection**
  - **Marquee / Block Selection:** Click and drag across empty areas or list columns to select multiple files and folders at once, alongside `⌘ + Click` and `Shift + Click`.
  - **Drag-and-Drop (Internal & External):** Drag items between folders or sidebar shortcuts (defaults to **Move** on local drives; hold `Option (⌥)` to **Copy**), or drag files directly from macOS Finder into any folder or remote WebDAV directory.
  - **Clipboard & Context Menu:** Copy (`⌘C`), Cut (`⌘X`), Paste (`⌘V`), Move Here, Copy Path / WebDAV URL, New Folder (`⇧⌘N`), and batch Delete (`⌘⌫`).
- **Multi-Server WebDAV & Folder Sync**
  - Connect to multiple WebDAV servers with optional self-signed/internal TLS certificate support.
  - Browse remote WebDAV directories, upload files via drag-and-drop or file picker, and open remote files directly.
  - Configure automated sync profiles (with optional macOS junk exclusion such as `.DS_Store`) and monitor real-time sync logs in the **Activity** panel.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend & Native Shell:** Rust, Tauri v2 (`plugin-dialog`, native macOS window effects, async WebDAV & filesystem commands)

---

## Project Structure

```text
zilog-drive/
├── src/
│   ├── assets/             # App logo and static assets
│   ├── components/
│   │   ├── ActivityPanel.tsx
│   │   ├── ContextMenu.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── FileList.tsx
│   │   ├── Modals.tsx
│   │   ├── SettingsPanel.tsx
│   │   ├── Sidebar.tsx
│   │   ├── Toast.tsx
│   │   └── Toolbar.tsx
│   ├── hooks/
│   │   └── useFinder.ts    # Core state, tabs, clipboard, DnD, and Tauri IPC
│   ├── App.tsx
│   ├── constants.ts
│   ├── types.ts
│   └── utils.ts
└── src-tauri/              # Rust backend, WebDAV engine, and Tauri config