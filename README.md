# umean-note

个人笔记应用：桌面端与手机端共用同一套笔记内容，本地保存，随时读写。

## 怎么组织

笔记按三层摆放：

**书架 → 书 → 文章**

- 书架：像书架上的一层
- 书：某一层上的一本书
- 文章：书里的一篇正文

另外还有**随记**：短片段，可在写文章时插入（桌面端输入 `/`）。

书架、书、文章的顺序可以自己调整（桌面端右键「上移 / 下移」）。

## 怎么用

需要 Node.js ≥ 20，包管理器用 **pnpm**。

```bash
pnpm install
```

### 桌面端

```bash
pnpm run dev:desktop
```

打包安装包（产物在 `apps/desktop/release/`）：

```bash
# macOS：.dmg / .zip（在 Mac 上执行）
pnpm run dist:desktop:mac

# Windows：
# - 在 Mac/Linux：打出 zip（可解压运行 umean.exe）
# - 在 Windows：额外打出 NSIS 安装包 *-win-setup.exe
pnpm run dist:desktop:win

# 同时打 mac + win（当前机器能打的目标）
pnpm run dist:desktop
```

未配置代码签名时，本机可安装使用；对外分发建议再补签名（macOS 公证 / Windows 签名）。

### 手机端

```bash
pnpm run dev:mobile
```

本地打包（不走 EAS 云端，产物在 `apps/mobile/release/`）：

```bash
# Android APK（需本机 Android SDK / JDK）
pnpm run dist:mobile:android

# 更容易直接安装的 debug APK
pnpm run dist:mobile:android:debug

# 上架用的 AAB
pnpm run dist:mobile:android:aab

# iOS Archive（仅 macOS + Xcode；导出 IPA 还需签名）
pnpm run dist:mobile:ios
```

首次会执行 `expo prebuild` 生成 `android/`、`ios/`（已 gitignore）。  
Android release 正式分发需自行配置 keystore；本地试用可用 debug 包。

### 类型检查

```bash
pnpm run typecheck
```
