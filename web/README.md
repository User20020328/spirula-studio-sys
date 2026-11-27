# Spirula Studio Web

浏览器端三维重建与报告平台（演示前端）。与桌面 C++ 客户端独立；训练与重建由服务端执行，本仓库首期使用 Mock 服务演示完整业务链路。

## 启动

```bash
cd sys/web
npm install
npm run dev
```

- 默认 `VITE_API_MODE=mock`（演示服务）
- 构建：`npm run build`
- 类型检查：`npm run typecheck`
- 测试：`npm test`

## 目录

- `src/pages/` — 路由页面（概览、项目、数据集、训练、模型工作台、报告）
- `src/services/` — API 契约与 Mock 实现
- `src/services/mock/mockDb.ts` — 演示数据 localStorage 持久化
- `src/services/persistence/blobStore.ts` — IndexedDB 存截图/大文件
- `src/adapters/ViewerAdapter.tsx` — R3F 演示场景（非真实 PLY）
- `src/mocks/seedData.ts` — 种子数据（3 项目、训练/模型/报告样例）

## Mock 模式

- 登录使用 **本地演示认证**（见 `/login`）
- 刷新后保留项目、任务、模型、报告（localStorage + IndexedDB）
- 异步任务由 `JobSubscriptionHub` 单例推进，页面切换不重复启定时器

## 登录与权限（Mock）

- 未登录访问业务路由会跳转 `/login`；支持 `?redirect=` 深链回跳。
- 演示账号见登录页说明：`admin` / `analyst`（仅本地 Mock，**非生产安全**）。
- 权限：`src/domain/permissions.ts` + `usePermission`；Mock 业务服务经 `mockAccess` 按 `projectId` 校验。
- 管理员：`/admin/users` 用户管理；`admin.settings` 可见服务端连接与清除本地数据。

## 待接入

| 能力 | 说明 |
|------|------|
| 认证与会话 | `POST /auth/login`（HttpOnly Cookie）、`GET /auth/me`、`POST /auth/logout`；`credentials: include` |
| 用户与授权 | `GET/POST/PATCH /admin/users`；各业务 API 服务端按用户 `projectIds` 鉴权 |
| HTTP API | 实现 `src/services/http`，设置 `VITE_API_MODE=http` |
| 真实 3D 渲染 | 服务端模型 URL；可选外链独立 `viewer/` 静态站 |
| 几何编辑写回 | 服务端编辑 API，前端已标注「待接入」 |
| PDF 导出 | 当前为浏览器「打印 / 保存为 PDF」 |

## 两类报告（事故至少一种）

每项目两种槽位：**record（现场记录图）** / **scene（现场实景记录图）**，`(projectId, kind)` 唯一；每个事故至少需要其中一种。

- 服务：`services.reports.getProjectSlots`、`getOrCreate`、`setMainImage`
- 主图：每份报告仅 `mainImageAssetId` + 可选 `sourceScreenshotId`
- 工作台回程：`/models/:id/workbench?mode=view|edit&reportId=&modelVersionId=&returnTo=`
- 历史 kind：`plan→record`，`overhead|scan→scene`（`normalizeReportKind`）

## 模型工作台（查看 / 编辑）

- **同一路由、单 Canvas**：`/models/:modelId/workbench?mode=view|edit`；切换模式不重挂渲染器，相机与图层状态保留在 `useWorkbenchViewStore`。
- **查看模式**：导航、图层、测距结果只读、截图与报告；无保存/撤销/几何编辑工具。
- **编辑模式**：选择（点/框/椭圆/多边形/套索/画笔）、清理裁剪（按选区、漂浮点、高度、半径）、变换、测量标定、标注；撤销/重做（几何 Op 栈 + 测量/标注）；**保存新版本**写入 `editManifestJson`（演示），**不写 PLY**。
- **清理裁剪**：`activePreview` + `previewDeleteMask` 与真删分离；存在未应用预览时禁止保存；裁切/删除基于**预览抽样点**（非全量 PLY，状态栏与能力位说明）。
- **车辆识别（查看/编辑共用）**：`VehicleRecognitionPanel` + `mockVehicleService`（`demo: true`）；固定批次截图与 2D 框、视口 3D 标签；几何编辑后锚点 `stale`；顶栏可导出标注图；manifest 可选 `vehicleBatchId`。
- **演示点云**：`DemoSplatDocument` 按模型 ID 确定性抽样预览；声明总数 vs 预览点数在状态栏区分。
- **标定/测量**：两点参考 + 已知距离；未标定不显示米制；会话级，关闭页面需重新标定。
- **待接入**：全量点云裁切与 GPU worker、服务端车辆推理与真实深度锚点、连通区域选取、真实 PLY 渲染与几何写回、SH 旋转保存、高级属性筛选。

模板字段与版式见 `src/domain/reportTemplates.ts` 与 `src/components/reports/ReportDocument*.tsx`（参考 `ref_report`）。

## 数据集生成（三步向导）

路由：`/datasets/new` → 添加素材 → 确认处理方案 → 生成；完成后在 `/datasets/:id?tab=result` 查看**稀疏重建预览**（非训练后的高斯模型）。

### 用户可见选项

- 项目、数据集名称（自动建议，可改）、上传素材、视频时间范围、素材类型、处理档位（快速/标准/精细）、可选干扰处理
- **更多设置**：抽帧、图像数量上限、最长边

### 已从普通流程隐藏（由 `datasetPresets.ts` 映射到 `executionConfig`）

COLMAP 引擎选择、特征器/匹配器名称、相机共享、GPU、SAM 版本、深度法线推理等 — 待 HTTP API 时再暴露高级表单。

### 预览数据来源（Mock）

`services.datasets.getPreview` 返回 `mocks/datasetPreviewDemo.ts` 固定点云与相机位姿，标记 `isDemo: true`。真实后端接入后改为加载服务端预览资源。

### 服务契约（Mock）

- `createOrUpdateDraft` / `startJobWithConfig`（单飞锁防重复提交）
- `getJobForDataset` 刷新恢复进度
- `listImages` / `getPreview` / `reprocess`

## 训练任务创建

路由：`/training/new`（可从数据集详情、项目页带入 `projectId` / `datasetId`）。

- **训练方案**（速度档位）：快速出结果 → `quality=low`（15k 迭代 / 20万 cap）；均衡推荐 → `medium`（30k / 100万）；高精度细节 → `high`（50k / 300万）。映射与桌面 `TrainConfig.h` `train_resolve_macros` 一致；不含 ultra。
- **训练算法**（原「基元」）：仅 **3DGS / Mip / 3DGUT**（CLI `primitive`）。与方案独立；按数据集类型给出推荐，不强制切换。
- **配置适配**：`src/domain/trainingPresets.ts` 集中生成 `configSnapshot`；任务详情展示人类可读快照。
- **Mock**：演示进度与指标；创建任务有短时防重复提交锁；耗时/显存标注「预计」或「开始后估算」。
- **待接入**：HTTP 训练 API、全量 TrainConfig expert 字段、服务端真实 ETA/显存、stub 项（如 deblur、camera optimizer）。

## 查看器说明

桌面仓库 `spirula-studio-2026.9.20/viewer` 为独立 WebGL2+WASM 查看器，**本期 Web 未嵌入**。后续可通过服务端提供模型下载地址再集成。