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

静态站点的产物位于 `dist/`。部署到 GitHub Pages 的仓库子路径时，在构建命令中指定路径，例如 `npm run build -- --base=/PersonWeb/`。

新增和编辑内容和阅读状态保存在当前浏览器。可从站点设置导出或恢复 JSON 快照。

## 发布 Obsidian 笔记

```bash
npm run sync:obsidian -- --vault "/路径/供公开发布的笔记"
```

也可以通过 `OBSIDIAN_VAULT_DIR` 指定发布目录。同步生成卡片索引和按需加载的正文，供生产构建使用。生成正文随静态站点公开，请在发布前检查 `src/data/generatedCards.ts` 和 `src/data/generatedCardContent.json`。现有内容可以直接构建，未指定发布目录时同步命令会保留现有文件。
