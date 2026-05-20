# 评价助手

[English](README_EN.md) | 简体中文

评价助手是一个基于微信小程序的多指标综合评价与决策辅助工具。用户可以创建评价项目，录入候选对象、评价指标和原始数据，系统使用熵权法结合用户偏好权重计算综合得分，给出排序结果和推荐对象。

项目同时提供 AI 辅助能力，用于推荐评价指标、判断 Excel 导入指标类型、生成结果解释。AI 只作为录入和解释辅助，不替代后端的熵权法计算结果。

## 功能概览

- 创建、查看和删除评价项目
- 管理候选对象和评价指标
- 支持正向指标 `benefit` 和负向指标 `cost`
- 支持手动录入评价数据
- 支持 Excel 文件导入评价矩阵
- 使用熵权法计算客观权重
- 融合用户偏好权重和客观权重
- 输出候选对象综合得分、排名和推荐结果
- 保存历史项目、分析结果和权重结果
- 支持内置示例模板
- 支持 AI 推荐指标、AI 判断指标类型、AI 生成推荐理由

## 技术栈

| 模块       | 技术                                             |
| ---------- | ------------------------------------------------ |
| 小程序端   | 微信小程序原生开发、Skyline 渲染器、glass-easel  |
| 后端       | Node.js、Express                                 |
| 数据库     | SQLite、better-sqlite3                           |
| Excel 解析 | multer、xlsx                                     |
| AI 调用    | 后端代理调用 DeepSeek 兼容 Chat Completions 接口 |

## 目录结构

```txt
评价助手/
├─ backend/                 # Node.js + Express 后端服务
│  ├─ routes/               # API 路由
│  ├─ utils/                # 熵权法和 AI 工具
│  ├─ db.js                 # SQLite 初始化和表结构
│  ├─ server.js             # 后端入口，默认端口 3000
│  ├─ data.db               # 本地 SQLite 数据库
│  ├─ api-key.txt           # AI API Key，本地开发可选
│  └─ package.json
├─ miniprogram/             # 微信小程序端代码
│  ├─ pages/                # 页面
│  ├─ components/           # 公共组件
│  ├─ utils/api.js          # 小程序请求封装
│  ├─ app.js
│  └─ app.json
└─ docs/                    # 需求文档和接口文档
```

## 环境要求

- Node.js 18 或更高版本
- npm
- 微信开发者工具
- Windows、macOS 或 Linux 均可运行后端

## 后端运行

进入后端目录安装依赖：

```bash
cd backend
npm install
```

启动服务：

```bash
npm start
```

服务默认监听：

```txt
http://localhost:3000
```

API 基础地址：

```txt
http://localhost:3000/api
```

启动时会自动初始化 SQLite 表结构，数据库文件位于 `backend/data.db`。

## 小程序运行

1. 打开微信开发者工具。
2. 导入 `miniprogram/` 目录。
3. 确认后端服务已在本机 `3000` 端口启动。
4. 本地调试时，建议在微信开发者工具中勾选“不校验合法域名、web-view、TLS 版本以及 HTTPS 证书”。

小程序请求地址配置在：

```txt
miniprogram/utils/api.js
```

默认值为：

```js
const BASE_URL = 'http://localhost:3000/api'
```

如需真机调试，需要把 `localhost` 改成电脑在局域网内可访问的 IP，并确保手机和电脑在同一网络。

## AI 配置

后端 AI 工具位于 `backend/utils/ai.js`，默认使用：

```txt
https://api.deepseek.com/v1
```

API Key 支持两种配置方式：

1. 在 `backend/api-key.txt` 中写入 API Key。
2. 使用环境变量 `AI_API_KEY`。

可选环境变量：

```txt
AI_API_KEY=你的 API Key
AI_API_BASE_URL=https://api.deepseek.com/v1
```

如果没有配置 API Key，核心的项目创建、数据录入、Excel 导入和熵权法分析仍可使用，AI 相关接口会返回错误。

## 核心计算逻辑

评价助手采用“熵权法客观权重 + 用户偏好权重”的组合方式。

1. 对原始数据进行标准化。
   - 正向指标：数值越大越好，例如评分、续航、满意度。
   - 负向指标：数值越小越好，例如价格、距离、等待时间。
2. 使用熵权法计算每个指标的客观权重。
3. 对用户输入的偏好权重进行归一化。
4. 按项目的 `preference_ratio` 融合两类权重。
5. 根据最终权重计算每个候选对象的综合得分。
6. 按得分降序生成排名。

权重融合公式：

```txt
final_weight = preference_ratio * user_weight + (1 - preference_ratio) * entropy_weight
```

其中：

- `preference_ratio = 0`：完全采用熵权法客观权重
- `preference_ratio = 0.5`：客观权重和用户偏好各占一半
- `preference_ratio = 1`：完全采用用户偏好权重

## 数据库表

后端启动时会自动创建以下表：

| 表名                | 说明                     |
| ------------------- | ------------------------ |
| `projects`        | 评价项目                 |
| `alternatives`    | 候选对象                 |
| `criteria`        | 评价指标                 |
| `values_data`     | 原始评价数据             |
| `results`         | 分析结果和排名           |
| `weights`         | 熵权、用户权重和最终权重 |
| `ai_explanations` | AI 推荐理由历史          |

## 主要接口

| 方法       | 路径                                            | 功能                 |
| ---------- | ----------------------------------------------- | -------------------- |
| `GET`    | `/api/projects`                               | 获取项目列表         |
| `POST`   | `/api/projects`                               | 创建项目             |
| `GET`    | `/api/projects/:projectId`                    | 获取项目详情         |
| `PUT`    | `/api/projects/:projectId`                    | 修改项目             |
| `DELETE` | `/api/projects/:projectId`                    | 删除项目             |
| `GET`    | `/api/projects/:projectId/alternatives`       | 获取候选对象         |
| `POST`   | `/api/projects/:projectId/alternatives`       | 添加候选对象         |
| `POST`   | `/api/projects/:projectId/alternatives/batch` | 批量添加候选对象     |
| `GET`    | `/api/projects/:projectId/criteria`           | 获取评价指标         |
| `POST`   | `/api/projects/:projectId/criteria`           | 添加评价指标         |
| `POST`   | `/api/projects/:projectId/criteria/batch`     | 批量添加评价指标     |
| `GET`    | `/api/projects/:projectId/values`             | 获取原始数据         |
| `POST`   | `/api/projects/:projectId/values`             | 保存原始数据         |
| `POST`   | `/api/import/excel`                           | 上传并解析 Excel     |
| `POST`   | `/api/import/save`                            | 保存 Excel 导入项目  |
| `POST`   | `/api/projects/:projectId/analyze`            | 执行综合评价分析     |
| `GET`    | `/api/projects/:projectId/results`            | 获取分析结果         |
| `GET`    | `/api/projects/:projectId/full`               | 获取项目完整数据     |
| `GET`    | `/api/templates`                              | 获取内置模板         |
| `POST`   | `/api/templates/:templateId/create`           | 根据模板创建项目     |
| `POST`   | `/api/ai/generate-criteria`                   | AI 推荐评价指标      |
| `POST`   | `/api/ai/detect-criteria-types`               | AI 判断指标类型      |
| `POST`   | `/api/ai/explain-result`                      | AI 生成推荐理由      |
| `GET`    | `/api/projects/:projectId/ai-explanation`     | 获取历史 AI 推荐理由 |

更完整的接口说明见 `docs/评价助手_接口文档.md`。

## 使用流程

### 手动录入流程

1. 创建评价项目。
2. 添加候选对象。
3. 添加评价指标，并设置指标类型和用户偏好权重。
4. 录入每个候选对象在每个指标下的原始数值。
5. 执行综合评价分析。
6. 查看推荐对象、排名、权重和结果解释。

### Excel 导入流程

1. 选择并上传 Excel 文件。
2. 后端解析候选对象、指标和数据矩阵。
3. 用户确认或修改指标类型和用户偏好权重。
4. 保存为评价项目。
5. 执行综合评价分析。
6. 查看分析结果。

Excel 推荐格式：

| 候选对象 | 价格 | 评分 | 续航 | 重量 |
| -------- | ---: | ---: | ---: | ---: |
| A 耳机   |  199 |  4.6 |   30 |  180 |
| B 耳机   |  299 |  4.8 |   40 |  210 |
| C 耳机   |  159 |  4.4 |   25 |  160 |

第一行是表头，第一列是候选对象名称，其余列是评价指标。

## 常见问题

### 小程序请求后端失败

先确认后端已启动，并能访问：

```txt
http://localhost:3000/api/projects
```

如果在微信开发者工具中调试本地接口，确认已勾选“不校验合法域名、web-view、TLS 版本以及 HTTPS 证书”。

### 真机调试无法访问接口

真机不能访问电脑上的 `localhost`。需要把 `miniprogram/utils/api.js` 中的地址改为电脑局域网 IP，例如：

```js
const BASE_URL = 'http://192.168.1.10:3000/api'
```

同时确认防火墙允许手机访问电脑的 `3000` 端口。

### AI 接口不可用

检查 `backend/api-key.txt` 或 `AI_API_KEY` 是否已配置。AI 不可用不会影响核心评价计算流程。

### 中文显示乱码

当前仓库中部分历史文档和源码提示文本存在编码乱码。运行逻辑主要依赖接口字段和数据库结构，若需要展示给用户，建议后续统一把源码和 Markdown 文件保存为 UTF-8 编码，并修复已乱码的中文文案。

## 参考文档

- `docs/评价助手_需求文档.md`
- `docs/评价助手_接口文档.md`
