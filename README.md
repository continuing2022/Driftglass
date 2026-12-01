# Continuing · 笔记与作品

Continuing 的个人站点，使用 React、TypeScript、Vite 和 Three.js。作品区的应用预览在浏览器中运行。

- **首页** 可在互动与简洁模式间切换，预览最新三篇手记。互动模式可以拖拽立体字、投放物件和切换重力。简洁模式用点阵呈现同一字样。
- **作品** 收录 Foliora、FoodNote、Stomplike、Feishu Lite Blocks、Dailo 和 Engineering Agent Skills。打开作品详情即可查看演示、实现说明和源码。
- **手记**（`?view=notes`）可以滚动翻阅纸堆。简洁模式和系统减弱动态效果使用静态卡片。完整索引支持按分类筛选，按标题、摘要或标签搜索，在目录、卡片和画布间切换，以及新增、编辑和置顶。

## 本地运行

```bash
npm ci
npm run dev
npm run build
npm run preview
```

静态站点的产物位于 `dist/`。在 GitHub 仓库中打开 **Actions → Deploy to GitHub Pages**，选择 `main` 分支并运行工作流即可发布。工作流会根据 Pages 设置指定资源基础路径。本地构建 GitHub Pages 仓库子路径版本时，可运行 `npm run build -- --base=/Driftglass/`。

## 接入 Web 作品实站

在 `.env.local` 中为 Foliora 设置 `VITE_FOLIORA_DEMO_URL`；Stomplike 默认指向已部署的 `https://continuing2022.github.io/Stomplike/`，也可通过 `VITE_STOMPLIKE_DEMO_URL` 覆盖。使用 GitHub Pages 发布作品集时，可在 GitHub Actions Variables 配置同名变量，然后运行部署工作流。生产地址使用 HTTPS。变量留空时，未配置实站的作品会打开可点击的站内演示。

项目服务器在 `Content-Security-Policy` 的 `frame-ancestors` 中允许作品集的 origin，并检查响应里的 `X-Frame-Options` 是否会阻止嵌入。Foliora 的地址宜指向公开的访客演示页，访客可以直接点开示例问答。Web 舞台也提供新窗口入口。

跨域项目可以用 `Access-Control-Expose-Headers: Content-Security-Policy, X-Frame-Options` 让作品集检查嵌入限制。如果项目接入消息桥，可以在 `src/data/projects.ts` 设置 `requireReadyMessage: true`，目标页收到 `continuing:preview:ping` 后，通过 `postMessage` 回复 `continuing:preview:ready`。目标页内按 Esc 时发送 `continuing:preview:escape`，让作品集恢复交互遮罩。目标页应校验消息来自作品集，并使用作品集的明确 origin。浏览器未暴露失败原因时，访客可以用舞台下方的「无法显示？」返回封面。

## 替换作品素材

在 `src/data/projects.ts` 更新移动作品的 `demoVideo` 和 `screenshots`。数组第 3 项用于作品封面和录屏预览，所有五项都在作品详情的画廊里。FoodNote 的录屏和日历、每日回顾截图位于 `src/assets/resource/`。拿到四餐记录或风格插画的素材后，将图片放在同一目录并导入，再用 `{ title, src, alt }` 替换对应的 `mock` 配置。Dailo 的实机截图来自 `public/shots/dailo/`。Web 作品可在同一份配置里设置 `coverImage`，用于未部署或无法嵌入时的预览。

未配置 Supabase 时，网页编辑和阅读状态保存在当前浏览器。可从站点设置导出或恢复本地 JSON 快照。

## 启用云端笔记

前端可继续部署到 GitHub Pages。Supabase Postgres 保存笔记，Supabase Auth 提供站长登录。数据库权限仅允许站长编辑或查看草稿，访客可以读取公开笔记。阅读状态保存在各自浏览器中。

1. 在 Supabase 创建项目，在 SQL Editor 运行 [supabase/schema.sql](supabase/schema.sql)。如果项目曾使用旧建表脚本，重新运行本文件后也需要执行下一步，绑定站长账号的 UID。
2. 在 **Authentication → Users** 创建邮箱和密码账号，确认邮箱。将下方示例 UUID 和邮箱替换为这位已创建用户的 UID 和邮箱，在 SQL Editor 中登记站长。这个站点只需要站长登录，可关闭新用户注册。

   ```sql
   insert into public.app_owners (email, user_id)
   values ('owner@example.com', '00000000-0000-0000-0000-000000000000')
   on conflict (email) do update set user_id = excluded.user_id;
   ```

3. 复制 `.env.example` 为 `.env.local`，填写项目 URL 和 publishable key（旧项目可使用 anon key）。部署到 GitHub Pages 时，在仓库的 **Settings → Secrets and variables → Actions → Variables** 添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_PUBLISHABLE_KEY`。数据库密码、secret key 和 service role key 应仅留在服务端。
4. 重启开发服务，在网站页脚的 **站点设置 → 笔记管理** 登录。点击 **发布预置笔记**，把原有公开笔记和完整正文导入。配置完成后，笔记列表以云端为准，初次迁移完成前公开笔记列表为空。可以先在本地完成导入，再发布已配置的前端。
5. 有浏览器旧笔记时，使用 **导入当前浏览器笔记** 或 **从备份导入笔记**。已修改的预置笔记会导入为草稿副本，方便核对和继续编辑。重复导入会跳过数据库中已有的 ID。其他设备上的旧笔记可分别导出备份后导入。

在笔记区点击 **新建笔记**，用 **可见范围** 选择保存草稿或公开发布。已发布笔记可以转回草稿。云端保存后，换设备登录即可继续编辑。站点设置里的本地备份仍用于浏览器数据。

## 发布 Obsidian 笔记

```bash
npm run sync:obsidian -- --vault "/路径/供公开发布的笔记"
```

也可以通过 `OBSIDIAN_VAULT_DIR` 指定发布目录。同步生成卡片索引和按需加载的正文，供生产构建使用。生成正文随静态站点公开，请在发布前检查 `src/data/generatedCards.ts` 和 `src/data/generatedCardContent.json`。现有内容可以直接构建，未指定发布目录时同步命令会保留现有文件。启用云端笔记后，可通过 **笔记管理 → 发布预置笔记** 添加本次生成的新笔记，已在云端的笔记通过网页编辑。
