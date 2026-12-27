<div align="center">
  <img src="favicon.png" width="96" height="96" alt="Todo Matrix">
  <h1>Todo Matrix · 四象限待办清单</h1>
  <p>基于<b>艾森豪威尔矩阵</b>（重要 / 紧急 四象限）的桌面待办清单 App。<br>纯前端 + 原生 macOS 外壳，数据全部保存在本地。</p>
</div>

---

## ✨ 功能

- **四象限管理**：重要紧急 / 重要不紧急 / 紧急不重要 / 不重要不紧急，四个模块固定一屏、各自独立滚动。
- **Today 面板**：快速添加、选择归属象限；「未完成 / 已完成」两个 Tab（默认只看未完成）。
- **完成即归档**：勾选完成后停留 2 秒，自动归档到「已完成」，象限里不再显示。
- **二次编辑**：点击任意待办文字即可就地修改（回车/失焦保存，Esc 取消）。
- **拖拽**：同象限内上下拖拽排序、跨象限拖拽移动，带插入位置指示线；也可点标签选择象限。
- **安全操作**：删除单条 / 清除全部已完成都有二次确认弹窗。
- **中文输入法友好**：组词过程中的回车不会误提交。
- **本地持久化**：数据存浏览器 `localStorage`（原生 App 内即 WKWebView 的本地存储），离线可用。

## 日历与任务记录

- 在「四象限」和「日历」间切换。点日期查看当天的事件，选择任务后点「写记录」可为该日补记内容。选择未来日期时默认类型为「计划」。
- 在任一任务旁点笔记图标或「记录」，可按日期新增、编辑和删除多条内容记录、关键突破和计划。按 ⌘ Enter 或 Ctrl Enter 保存。时间线中的日期可跳转到对应的日历位置。
- 新建任务自动记录立项时间，勾选完成自动记下完成时间。历时按两个时间点的实际间隔计算，包含休息时间。未完成任务显示从立项至今的时长。取消完成后保留立项和记录，再次勾选时使用新的完成时间。
- 旧任务缺失的时间显示「待补录」，可在任务记录中点「补录时间」。调整时间时，完成不能早于立项，两者不能晚于现在。
- 在日历右上方选择单个任务，可查看起止日期、总历时及蓝线标出的任务周期。选择「全部任务」返回总览。
- 删除任务或清除已完成事项会同时删除相应的日历事件和记录。应用数据仍保存在本机。

## 🧱 项目结构

```
.
├── index.html          # 主界面、任务管理与本地存储
├── journal.js          # 日历、任务周期和记录编辑
├── journal.css         # 视图切换、日历和记录样式
├── favicon.png         # 应用图标（网页/窗口用）
├── native-app/         # macOS 原生外壳（WKWebView + 本地静态服务器）
│   ├── main.m          #   Objective-C 源码
│   ├── Info.plist      #   bundle 配置
│   ├── build.sh        #   一键编译 + 组装 + 安装 + 注册
│   ├── make_icon.py    #   由 icon-source.png 生成圆角 .icns（需 Pillow）
│   ├── icon-source.png #   图标原图
│   └── AppIcon.icns    #   已生成的图标
├── Todo Matrix.dc.html # 原始 Claude Design 设计稿（存档，非运行所需）
├── support.js          # 上者依赖的 Claude Design 运行时（存档）
└── _ds/                # 上者依赖的设计系统（存档）
```

## 🚀 使用

### 方式一：直接当网页用
用任意静态服务器起在本地即可（`localStorage` 在 `file://` 下受限，建议用 http）：

```bash
python3 -m http.server 8791
# 浏览器打开 http://127.0.0.1:8791/index.html
```

### 方式二：装成 macOS App（推荐）
原生外壳会自动在 `127.0.0.1` 起一个本地静态服务器并用 WKWebView 加载，拥有独立窗口、Dock 图标与运行指示。

```bash
cd native-app
bash build.sh          # 编译 + 安装到 /Applications
# bash build.sh --icon # 需要从 icon-source.png 重新生成图标时（需 Pillow）
open "/Applications/Todo Matrix.app"
```

> 构建要求：macOS + Xcode Command Line Tools（`clang`）。原生外壳用 **Objective-C + clang** 编译（不用 `swiftc`）。

## 🗄️ 数据

- 存储键：`localStorage["baimu-todo-matrix"]`，结构为 `{ todos: [...], seq: number }`。
- 每条任务可选字段为 `createdAt`（立项）、`doneAt`（完成），均为毫秒级时间戳，以及 `entries`（记录列表）。每条记录含 `id`、`day`（本地 YYYY-MM-DD）、`kind`（note、milestone 或 plan）及 `text`。缺少这些字段的旧任务可直接读取。
- 原生 App 的数据在其自身的 WebKit 存储中（`~/Library/WebKit/<bundle-id>/…/localstorage.sqlite3`），与浏览器隔离。
- 本仓库**不包含**任何个人待办数据（已在 `.gitignore` 中排除）。

## ⚙️ 技术说明

- 原生外壳固定用 `http://127.0.0.1:8791`（而非 `file://`）加载，以保证 `localStorage` 持久化；`Info.plist` 中的 `NSAllowsLocalNetworking` 允许该本地请求。
- `main.m` 中的内容目录为绝对路径，移动项目位置后需同步修改并重新构建。

## 📄 许可

个人项目。如需开源许可可自行添加（例如 MIT）。

<sub>Built with Claude Code · 设计基于 Claude Design</sub>
