# Spirula Studio Web — Agent 协作说明

- Web 前端代码仅在 `sys/web/` 目录维护。
- **不要**修改 `spirula-studio-2026.9.20/` 下的 C++ 客户端、CUDA/Vulkan 与 CMake 构建配置。
- 独立浏览器查看器位于客户端 `viewer/`，Web 首期不嵌入；后续通过服务端 API 对接。
- 业务逻辑放在 `src/services/`，页面组件只做展示与交互。