# SDD Spec: Cloud Sync Job Tracker

## 0. Open Questions (MUST BE CLEAR BEFORE CODING)
- [x] 云端后端方案采用 Supabase 作为第一版数据库服务。
- [x] 采用 Supabase Auth 邮箱登录，预留多用户账号体系；每个用户只能访问自己的投递记录。
- [x] 前端部署目标采用 GitHub Pages。
- [x] 不迁移当前浏览器 `localStorage` 中已有投递数据到云端。
- [x] 第一版不实现离线编辑与自动冲突同步；手机端需联网查看云端数据。

## 1. Requirements (Context)
- **Goal**: 将现有秋招投递管理系统从单机浏览器本地存储升级为云端同步版本，使用户可在手机和电脑浏览器访问同一份投递数据，电脑关机后数据不丢失。
- **Current State**:
  - `index.html`、`styles.css`、`app.js` 已实现静态前端。
  - 现有数据保存在浏览器 `localStorage`，只对当前设备和当前浏览器可见。
  - 已支持新增、编辑、删除、搜索、状态筛选、统计、CSV 导出。
- **Confirmed Supabase Project**:
  - Project URL: `https://mdmfbgrxtbsyysofzfrq.supabase.co`
  - Publishable/anon key 已由用户提供，允许用于前端浏览器连接。
  - 禁止在前端或仓库中写入 Supabase `service_role key`、数据库密码、个人登录密码。
- **Confirmed GitHub Repository**:
  - Repository URL: `https://github.com/JialinWan000/find-a-job`
  - Local branch: `main`
  - Push status: 初始代码已推送到 `origin/main`。
- **In-Scope**:
  - 引入云数据库保存投递记录。
  - 保持当前表单字段：企业名称、岗位名称、投递链接、投递日期、当前状态、备注。
  - 支持电脑和手机浏览器查看同一份数据。
  - 继续支持新增、编辑、删除、搜索、状态筛选、统计、CSV 导出。
  - 提供基础配置说明，说明如何填写云服务 URL 和公开访问 Key。
  - 支持部署到 GitHub Pages。
- **Out-of-Scope**:
  - 不做简历投递自动化。
  - 不接入招聘网站账号登录或爬虫。
  - 不实现复杂权限审批、团队协作、消息通知。
  - 不迁移旧 `localStorage` 数据到云端。
  - 不支持手机端离线查看或离线编辑。

## 2. Architecture (Optional - Populated in INNOVATE)
- **Candidate Strategy A: Supabase + Static Frontend**
  - 前端继续使用原生 HTML/CSS/JavaScript。
  - Supabase 提供 PostgreSQL 数据库、REST API、可选 Auth。
  - 适合快速完成云同步，部署成本低。
- **Candidate Strategy B: 自建后端 + 数据库**
  - 新增 Node.js/Express 或其他后端服务。
  - 数据库可用 SQLite、PostgreSQL 或 MySQL。
  - 灵活性更高，但部署、维护、安全配置成本更高。
- **Recommendation**: 第一版采用 Strategy A。理由是当前项目是轻量个人工具，目标是尽快实现手机和电脑同步，Supabase 与静态前端匹配度最高。
- **Cost Research (2026-06-28)**:
  - Supabase 官方文档显示存在 Free、Pro、Team、Enterprise 计划。
  - Free Plan 可用于入门和探索平台，并提供 2 个免费项目额度。
  - Free Plan 当前包含每项目 500 MB 数据库容量、5 GB egress、50,000 MAU、1 GB Storage、500,000 Edge Function Invocations、2,000,000 Realtime Message Count、200 Realtime Peak Connections。
  - 对本项目而言，个人秋招投递记录通常只有几十到几百条文本数据，Free Plan 第一版预计足够。
  - 付费通常只在容量、访问量、项目数量、暂停限制、团队协作或高级能力超出免费额度时需要考虑。
- **Setup Requirements**:
  - 注册 Supabase 账号。
  - 创建一个 Supabase Project。
  - 创建 `applications` 数据表。
  - 获取 Project URL 与 anon public key，用于前端连接。
  - 配置 Row Level Security 策略；若先做个人单用户版本，需要控制写入权限，避免公开页面被他人随意写数据。
- **Security Decision Needed**:
  - 如果不做登录，前端静态页面一旦公开部署，持有公开配置的人可能尝试读写数据；必须用额外策略降低风险。
  - 推荐第一版采用 Supabase Auth 邮箱登录，仅允许登录用户访问自己的投递记录。
  - 简化替代方案是先本地使用云数据库，不公开部署页面，但手机访问仍需要部署或局域网/临时服务支持。

## 3. Detailed Design & Implementation (Populated in PLAN)
### 3.1 Data Structures & Interfaces
- `File: database.sql`
  - 用途：提供 Supabase SQL Editor 可直接执行的建表与 RLS 策略。
  - 表：`public.applications`
    - `id uuid primary key default gen_random_uuid()`
    - `user_id uuid not null references auth.users(id) on delete cascade`
    - `company text not null`
    - `position text not null`
    - `link text default ''`
    - `date date not null`
    - `status text not null`
    - `notes text default ''`
    - `created_at timestamptz not null default now()`
    - `updated_at timestamptz not null default now()`
  - 约束：`status` 仅允许 `已投递`、`笔试`、`一面`、`二面`、`HR面`、`Offer`、`已拒绝`、`已结束`。
  - RLS：
    - 启用 `alter table public.applications enable row level security;`
    - `select`：`auth.uid() = user_id`
    - `insert`：`auth.uid() = user_id`
    - `update`：`auth.uid() = user_id`
    - `delete`：`auth.uid() = user_id`

- `File: config.example.js`
  - `const SUPABASE_CONFIG = { url: "YOUR_SUPABASE_URL", key: "YOUR_SUPABASE_PUBLISHABLE_KEY" };`
  - 用途：给用户参考，不包含真实 key。

- `File: config.js`
  - `const SUPABASE_CONFIG = { url: "https://mdmfbgrxtbsyysofzfrq.supabase.co", key: "<用户已提供的 publishable/anon key>" };`
  - 用途：本地前端实际读取的 Supabase 配置。
  - 禁止写入：`service_role key`、数据库密码。

- `File: index.html`
  - 新增 Supabase CDN 脚本：`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`
  - 新增 `config.js` 脚本，加载顺序必须早于 `app.js`。
  - 新增认证区 DOM：
    - `#authPanel`
    - `#emailInput`
    - `#loginBtn`
    - `#logoutBtn`
    - `#userEmail`
    - `#authMessage`
  - 新增云同步状态 DOM：
    - `#syncStatus`
  - 现有投递管理主区域在未登录时禁用或隐藏；登录后显示。

- `File: styles.css`
  - 新增认证区、同步状态、禁用态样式。
  - 保持现有卡片、表单、统计、表格视觉风格。
  - 移动端认证区与工具栏纵向排列。

- `File: DEPLOY.md`
  - 说明 Supabase SQL Editor、Email Provider、Site URL、Redirect URLs 配置。
  - 说明 GitHub Pages 从仓库根目录部署静态站点。
  - 说明 `config.js` 只能包含 publishable key，禁止提交数据库密码和 `service_role key`。

- `File: app.js`
  - 全局变量：
    - `const supabaseClient = supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key);`
    - `let currentUser = null;`
    - `let records = [];`
  - 函数签名：
    - `async function init() -> Promise<void>`
    - `async function getSession() -> Promise<void>`
    - `async function signInWithEmail() -> Promise<void>`
    - `async function signOut() -> Promise<void>`
    - `async function loadCloudRecords() -> Promise<void>`
    - `async function saveRecord(payload: object) -> Promise<void>`
    - `async function deleteCloudRecord(id: string) -> Promise<void>`
    - `function mapDbRecord(row: object) -> object`
    - `function mapFormPayload() -> object`
    - 保留并适配：`clearForm()`、`editRecord(id)`、`getFilteredRecords()`、`render()`、`renderStats()`、`exportCsv()`、`escapeHtml(value)`。
  - 行为要求：
    - 页面加载时检查 Supabase session。
    - 未登录：显示邮箱登录面板，不请求投递数据。
    - 登录：读取当前用户 `applications` 数据。
    - 新增：插入 `user_id = currentUser.id` 的记录。
    - 编辑：按 `id` 更新当前用户记录。
    - 删除：按 `id` 删除当前用户记录。
    - 错误处理：所有 Supabase 错误显示在 `#syncStatus` 或 `#authMessage`。
    - GitHub Pages：应用必须可作为纯静态站点运行，不依赖本地开发服务器或后端进程。

### 3.2 Implementation Checklist
- [x] 1. 创建 `database.sql`，包含 `applications` 表、状态约束、更新时间触发器、RLS 策略。
- [x] 2. 创建 `config.example.js`，提供 Supabase 配置模板。
- [x] 3. 创建 `config.js`，写入用户提供的 Supabase URL 与 publishable/anon key。
- [x] 4. 更新 `index.html`，引入 Supabase SDK、`config.js`，增加邮箱登录、退出登录、同步状态。
- [x] 5. 更新 `styles.css`，补齐认证区、同步状态、未登录态、移动端布局样式。
- [x] 6. 重构 `app.js`，将 `localStorage` CRUD 替换为 Supabase Auth + Supabase Database CRUD。
- [x] 7. 保留 CSV 导出、搜索、状态筛选、统计功能，数据源改为云端 `records`。
- [x] 8. 增加 GitHub Pages 部署说明，明确仓库根目录静态站点方式和 Supabase Auth Redirect URL 配置。
- [x] 9. 执行 `node --check app.js` 验证语法。
- [x] 10. 输出 Supabase 控制台操作说明：用户需先在 SQL Editor 执行 `database.sql`，并在 Auth 设置中确认邮箱登录与 Redirect URL 可用。
