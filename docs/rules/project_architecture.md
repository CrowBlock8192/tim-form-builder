## 项目架构

### 前端架构规范

#### 📁 项目结构（apps/web/src）

```text
src/
├── api/                       # API 接口管理
│   ├── index.ts               # API 入口（统一导出各模块）
│   └── modules/               # 业务模块 API（一个功能页一个文件，snake_case 命名）
│
├── assets/                    # 静态资源
│   ├── images/                # 图片资源
│   └── icons/                 # 图标资源
│
├── components/                # 通用组件（PascalCase 目录 + index.vue 入口）
│
├── constants/                 # 常量定义
│
├── directives/                # 自定义指令
│   ├── permission.ts          # 权限指令
│   └── index.ts               # 指令注册
│
├── hooks/                     # 页面级通用 Hooks（useXxx 命名，返回对象）
│   └── usePager.ts            # 分页 Hook
│
├── composables/               # 跨页面全局/生命周期型组合函数
│
├── layout/                    # 页面布局（Navbar、Sidebar、Content 等）
│
├── router/                    # 路由配置
│   ├── index.ts               # 路由入口
│   └── modules/               # 模块路由
│
├── store/                     # 状态管理（Pinia）
│   ├── index.ts               # Store 入口
│   └── modules/               # 模块 Store
│
├── styles/                    # 全局样式
│
├── utils/                     # 工具函数
│   └── request.ts             # 请求封装（token 注入、统一错误提示）
│
├── views/                     # 业务页面
│   └── shares/                # 某个功能页（snake_case 目录）
│       ├── components/        # 功能页组件
│       │   └── TopStat.vue    # 页面内复用组件（PascalCase）
│       ├── modals/            # 弹窗页面
│       │   ├── index.ts       # 弹窗入口文件
│       │   └── renewal.vue    # 续期功能弹窗页面（kebab-case）
│       └── index.vue          # 分享功能主页面
│
├── App.vue                    # 根组件
└── main.ts                    # 应用入口

docs/                          # 项目文档
public/                        # 公共资源
package.json                   # 项目配置
```

页面拆分、弹窗调用、API 层、样式与命名等编码细节见《frontend-page-coding-standard.md》。
