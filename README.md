# Continuing · 笔记与作品

Continuing 的个人站点，使用 React、TypeScript、Vite 和 Tailwind CSS。作品区的应用预览在浏览器中运行。

- **首页** 展示精选作品、近期笔记和足迹。
- **笔记** 支持分类筛选，按标题、摘要或标签搜索，打开关联笔记，以及新增、编辑和置顶。
- **作品** 展示 CuproAgent & CuproExpress、Dailo、Stomplike、Feishu-Lite-Blocks，以及进行中的实验。
- **生活** 记录城市足迹和训练。训练三环统计最近 7 天，热力图展示过去 84 天的每日最高训练强度。新增记录会在笔记区生成关联卡片。

## 本地运行

```bash
npm ci
npm run dev
npm run build
npm run preview
```

静态站点的产物位于 `dist/`。在 GitHub 仓库中打开 **Actions → Deploy to GitHub Pages**，选择 `main` 分支并运行工作流即可发布。工作流会根据 Pages 设置指定资源基础路径。本地构建 GitHub Pages 仓库子路径版本时，可运行 `npm run build -- --base=/Driftglass/`。

未配置 Supabase 时，网页编辑和阅读状态保存在当前浏览器。可从站点设置导出或恢复本地 JSON 快照。

## 启用云端笔记

前端可继续部署到 GitHub Pages。Supabase Postgres 保存笔记，Supabase Auth 提供站长登录。数据库权限仅允许站长编辑或查看草稿，访客可以读取公开笔记。阅读状态、旅行足迹和训练记录仍保存在各自浏览器中。

1. 在 Supabase 创建项目，在 SQL Editor 运行 [supabase/schema.sql](supabase/schema.sql)。如果项目曾使用旧建表脚本，重新运行本文件后也需要执行下一步，绑定站长账号的 UID。
2. 在 **Authentication → Users** 创建邮箱和密码账号，确认邮箱。将下方示例 UUID 和邮箱替换为这位已创建用户的 UID 和邮箱，在 SQL Editor 中登记站长。这个站点只需要站长登录，可关闭新用户注册。

   ```sql
   insert into public.app_owners (email, user_id)
   values ('owner@example.com', '00000000-0000-0000-0000-000000000000')
   on conflict (email) do update set user_id = excluded.user_id;
   ```

3. 复制 `.env.example` 为 `.env.local`，填写项目 URL 和 publishable key（旧项目可使用 anon key）。部署到 GitHub Pages 时，在仓库的 **Settings → Secrets and variables → Actions → Variables** 添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_PUBLISHABLE_KEY`。数据库密码、secret key 和 service role key 应仅留在服务端。
4. 重启开发服务，在网站右上角的 **站点设置 → 笔记管理** 登录。点击 **发布预置笔记**，把原有公开笔记和完整正文导入。配置完成后，笔记列表以云端为准，初次迁移完成前公开笔记列表为空。可以先在本地完成导入，再发布已配置的前端。
5. 有浏览器旧笔记时，使用 **导入当前浏览器笔记** 或 **从备份导入笔记**。已修改的预置笔记会导入为草稿副本，方便核对和继续编辑。重复导入会跳过数据库中已有的 ID。其他设备上的旧笔记可分别导出备份后导入。

在笔记区点击 **新建笔记**，用 **可见范围** 选择保存草稿或公开发布。已发布笔记可以转回草稿。云端保存后，换设备登录即可继续编辑。站点设置里的本地备份仍用于浏览器数据。

## 发布 Obsidian 笔记

```bash
npm run sync:obsidian -- --vault "/路径/供公开发布的笔记"
```

也可以通过 `OBSIDIAN_VAULT_DIR` 指定发布目录。同步生成卡片索引和按需加载的正文，供生产构建使用。生成正文随静态站点公开，请在发布前检查 `src/data/generatedCards.ts` 和 `src/data/generatedCardContent.json`。现有内容可以直接构建，未指定发布目录时同步命令会保留现有文件。启用云端笔记后，可通过 **笔记管理 → 发布预置笔记** 添加本次生成的新笔记，已在云端的笔记通过网页编辑。
