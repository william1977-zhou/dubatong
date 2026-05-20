# 督办通 · 核心工作跟进平台

> 面向中型制造企业的核心工作跟进平台，MVP V1.0

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Node.js + NestJS + TypeScript |
| 前端 | Vue 3 + TypeScript + Vite |
| 数据库 | PostgreSQL |
| 全栈语言 | TypeScript |
| 部署 | Docker |

## 项目结构

```
督办通/
├── apps/
│   ├── api/          # NestJS 后端
│   │   └── src/
│   │       ├── main.ts
│   │       ├── app.module.ts
│   │       └── 事项/         # 事项模块（MVP 唯一模块）
│   │           ├── 事项.entity.ts
│   │           ├── 事项.module.ts
│   │           ├── 事项.controller.ts
│   │           ├── 事项.service.ts
│   │           └── dto/
│   └── web/          # Vue 3 前端
│       └── src/
│           ├── main.ts
│           └── App.vue        # 事项看板视图
├── docker-compose.yml
├── package.json      # Monorepo 根配置
└── README.md
```

## 快速启动

### 1. 使用 Docker（推荐）

```bash
# 启动数据库 + API + Web
docker-compose up -d

# 访问
# 前端: http://localhost:5173
# 后端 API: http://localhost:3000
```

### 2. 本地开发

**前置条件：**
- Node.js 18+
- PostgreSQL 14+

**启动后端：**
```bash
cd apps/api
npm install
npm run dev
```

**启动前端（新开终端）：**
```bash
cd apps/web
npm install
npm run dev
```

**数据库配置（本地）：**
```bash
# 创建数据库
psql -U postgres -c "CREATE DATABASE dubatong;"
psql -U postgres -c "CREATE USER dubatong WITH PASSWORD 'dubatong123';"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE dubatong TO dubatong;"
```

## API 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/事项` | 创建事项 |
| GET | `/api/事项` | 查询事项列表（支持 ?状态=?部门=?负责人） |
| GET | `/api/事项/:id` | 查询单个事项 |
| PATCH | `/api/事项/:id` | 更新事项 |
| DELETE | `/api/事项/:id` | 删除事项 |
| GET | `/api/事项/统计` | 统计（完成率、超时率等） |

## MVP 功能范围

✅ 事项 CRUD  
✅ 负责人 + 截止日期  
✅ 状态流转（待分派→待处理→进行中→待验收→已完成）  
✅ 紧急度标记（紧急/重要/一般）  
✅ 看板视图 + 统计  
✅ 红黄灯预警（超时率）  

❌ OKR 模块  
❌ 项目管理模块  
❌ 跨部门协作  
❌ 评估体系

## 版本规划

| 版本 | 内容 |
|---|---|
| MVP | 事项模块 + 看板 + 统计 |
| V1.0 | + 项目管理 + 里程碑 + 甘特图 |
| V1.1 | + OKR 管理 + 对齐视图 + 评分 |
| V1.2 | + 三板块联动 |
| V2.0 | + 制造业模板库 + 数据驾驶舱 |

## License

Private - All Rights Reserved
