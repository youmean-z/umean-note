# umean-note

个人笔记应用骨架：基于 [umean](https://cnb.cool/youmean/share/umean/umean) 编辑器核心，Electron 桌面端 + Expo/React Native 移动端，共享笔记领域模型。

## 架构

```text
umean-note/
  packages/
    shared/          # 笔记模型、仓储接口、内存实现、NoteService
  apps/
    desktop/         # Electron + Vite + React + umean/web
    mobile/          # Expo + TenTap + umean/tentap
```

| 层 | 包 | 说明 |
|---|---|---|
| 共享核心 | `@umean-note/shared` | `Note` / `NoteContent`(TipTap JSON) / `NoteRepository` / `NoteService` |
| 桌面 | `@umean-note/desktop` | `umean/web` 的 `createEditor` |
| 手机 | `@umean-note/mobile` | `umean/tentap` + `editor-html` |

正文唯一真相：**TipTap `JSONContent`**。两端 UI 不共享，业务与存储协议共享。

当前存储为 `MemoryNoteRepository`（进程内），后续可替换为文件 / SQLite 适配器，不必改 UI。

## 快速开始

需要 Node.js ≥ 20。

```bash
npm install
```

`prepare` 会自动编译 `@umean-note/shared`。

### 桌面端

```bash
npm run dev:desktop
```

### 移动端

```bash
npm run dev:mobile
```

### 类型检查

```bash
npm run typecheck
```

## 依赖关系

- 编辑器：`umean@^0.3.0`
- 桌面渲染：React 19 + electron-vite
- 移动：Expo 57 + `@10play/tentap-editor`

## 下一步（建议）

1. Desktop：本地文件 / SQLite 仓储实现  
2. Mobile：JSON ↔ TenTap 桥接读写与自动保存  
3. 可选：云同步协议放进 `packages/shared`
