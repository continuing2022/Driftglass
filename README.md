# Continuing · Spatial Knowledge & Life OS

基于 **React 19 + TypeScript + Vite + Framer Motion + Tailwind CSS** 构建的 **visionOS 空间液态玻璃（Liquid Glass）** 个人网站。

## 核心空间视图

1. **`Drift`（2.5D 景深漫游知识空间）**
   - **横竖交错异形玻璃片**：横向液态玻璃信息卡 + 竖排书签条（`writing-mode: vertical-rl`）自由分布、交叉重叠。
   - **Z 轴景深与重叠衰减**：根据远中近三层景深与实时包围盒遮挡面积计算透明度与清晰度衰减，持续缓慢微重力漂流使底层卡片自然浮现。
   - **真实光学折射与追光边缘**：基于自定义 SVG `feDisplacementMap` 置换滤镜、色散混合滤镜与 60fps 零重绘光标追光（`--mx / --my`）。
   - **动态共鸣推荐（5～8 张）**：结合未读权重、更新时间与实时悬停/阅读亲和度（含 Obsidian `[[双链]]` 传导）动态演化推荐集，悬停时点亮双链光丝。
   - **完整在线增删改与备份**：支持直接新建卡片、编辑 Markdown、删除卡片，以及一键导入/导出空间快照 JSON。

2. **`Craft`（分级 Bento 造物陈列台）**
   - **4 大旗舰主推舱（内置可交互微缩预览）**：
     - `CuproAgent & CuproExpress`：可切换模型并触发模拟混合 RAG + SSE 流式输出。
     - `Dailo`：内置点圆打卡桌面小组件交互预览 + Xcode 真机小组件高清快照。
     - `Stomplike · 跃迁王国`：纯代码实时渲染的 Canvas 2D 像素跳跃与粒子踩踏微画布。
     - `Feishu-Lite-Blocks`：可点击 `+` 唤起飞书块快捷插入菜单的编辑器小样。
   - **3 项孵化实验（WIP）**：`食光日记 (chart-the-map)`、`Ledger_AI`、`Engineering Agent Skills`。

3. **`Pulse`（足迹与身体律动舱）**
   - **足迹坐标星图**：点亮去过的城市经纬坐标与旅途随笔，支持快速新增城市足迹并同步生成竖排足迹签漂入 `Drift` 主空间。
   - **Apple Fitness 风格能量三环与 12 周热力矩阵**：记录力量举铁、户外跑步与综合运动，新增打卡实时同步至主空间。

## 本地运行与同步

```bash
# 从本地 Obsidian 仓库同步脱敏后的笔记与 [[双链关系]]
npm run sync:obsidian

# 启动本地开发服务器
npm run dev

# 类型检查与生产构建（可直接静态部署至 Vercel / GitHub Pages）
npm run build
```
