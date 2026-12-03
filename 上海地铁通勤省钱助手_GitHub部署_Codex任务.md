# Codex 部署任务：上海地铁通勤省钱助手 → GitHub Pages

**目标仓库：** https://github.com/hzh100/metro\
**预期网站：** https://hzh100.github.io/metro/\
**部署方式：** GitHub Actions 自动构建并发布到 GitHub Pages。

请在现有项目目录中直接执行以下任务。不要重新创建项目，不要覆盖已有代码，不要只给建议。先检查，再修改、测试、推送和部署。

## 1. 检查当前项目与 Git 状态

先检查：

-   当前目录是否为项目根目录，`package.json` 是否存在。
-   实际包管理器和 lockfile（npm / pnpm / yarn）。
-   当前分支、`git status`、最近提交。
-   `git remote -v` 是否已有 origin，是否指向
    `https://github.com/hzh100/metro`。
-   远程仓库是否已有 README、初始提交或其他文件。
-   项目的实际构建命令、构建输出目录。
-   是否使用 Vue Router 或其他 SPA 路由。

执行 Git 写入前，先检查并保留现有未提交修改。

**安全要求：**

-   不得使用 `git push --force`、`git reset --hard`、`git clean -fd`。
-   不得删除或覆盖远程仓库已有内容。
-   如果 origin 不存在，添加正确的
    origin；如果已存在且正确，不要重复添加。
-   如果 origin 指向其他仓库，先报告，不要擅自覆盖。
-   如果远程仓库有初始提交，先 fetch 并检查历史，再安全合并；禁止强推。
-   不提交 `.env`、密钥、Token、个人数据、`node_modules`、`dist`
    和缓存。
-   检查 `.gitignore`，至少正确忽略
    `node_modules/`、`dist/`、`.env*`（可保留
    `.env.example`）和日志文件。
-   推送前检查 `git status` 和 staged diff，确认没有敏感内容。

不要向我索要密码或
Token，也不要把任何凭据写进代码、配置或聊天。若需要授权，提示我使用 Git
Credential Manager、GitHub CLI 或浏览器登录完成。

## 2. 配置 Vite 子路径

本仓库名是 `metro`，部署 URL 是：

`https://hzh100.github.io/metro/`

因此 Vite 的 base 必须为：

``` ts
base: '/metro/'
```

请在现有 `vite.config.ts` 或 `vite.config.js`
中修改，保留原有插件、别名、测试配置等，不要直接覆盖整个配置文件。

检查所有资源路径：

-   JS/CSS、图片、Logo、图标、字体、favicon。
-   `public/` 目录下资源。
-   ECharts 等动态加载资源。
-   manifest（如果有）。
-   所有硬编码以 `/` 开头的资源地址。

确保项目在 `/metro/` 子路径下加载，不假设部署在域名根目录。优先使用 Vite
的 `import.meta.env.BASE_URL`、`import` 或正确的资源 URL 方式。

本地执行生产构建，并检查 `dist/index.html` 中生成的 JS/CSS
资源路径确实包含 `/metro/`。

## 3. 配置 GitHub Actions 自动部署

创建 `.github/workflows/deploy.yml`。

要求：

-   推送到仓库真实默认分支时自动部署。
-   支持 `workflow_dispatch` 手动触发。
-   Pull Request 可以执行构建和测试，但不能部署生产站点。
-   使用 Node.js LTS，并匹配项目实际 Node 版本。
-   根据项目包管理器使用正确的安装命令和缓存。
-   有 lockfile 时优先使用 frozen/clean install（npm 使用 `npm ci`）。
-   运行真实存在的测试脚本和生产构建。
-   将 `dist/` 上传为 Pages artifact。
-   使用 GitHub Pages 官方 Actions。
-   配置最小必要权限、并发控制。
-   不在 workflow 中写入任何密钥。

npm 项目可参考以下结构，并根据实际分支、Node 版本、脚本及官方当前稳定
Action 版本调整：

``` yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:
  pull_request:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test --if-present

      - name: Build
        run: npm run build

      - name: Upload Pages artifact
        if: github.event_name != 'pull_request'
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    if: github.event_name != 'pull_request'
    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

注意：

-   若默认分支不是 `main`，修改 workflow 分支。
-   若项目使用 pnpm/yarn，正确配置对应 setup/cache/install 命令。
-   若测试脚本实际叫 `test:unit` 等，使用真实命令。不能因为
    `--if-present` 跳过测试就宣称测试通过。
-   若项目有 typecheck/lint 脚本，应加入对应步骤。
-   Action 版本可采用 GitHub 官方当前推荐稳定版本，并验证 workflow。
-   PR 不得部署生产站点。

## 4. 检查 SPA 路由

如果没有路由，无需额外处理。

如果使用 Vue Router：

-   评估使用 hash history，或配置 GitHub Pages 兼容的 SPA fallback。
-   确保刷新子路由和直接访问子路由不会 404。
-   fallback 不能破坏 `/metro/` 子路径下的静态资源路径。
-   实际测试子路由直达和刷新。

不要为了部署而无必要地引入路由依赖。

## 5. 检查纯前端部署限制

GitHub Pages 是静态托管。确认：

-   项目不依赖必须在服务器运行的 API。
-   核心计算在浏览器端执行。
-   LocalStorage 正常。
-   节假日 JSON 数据在构建后能正确加载。
-   没有密钥进入前端构建产物。
-   不要将私密 API Key 放在 `VITE_`
    环境变量中，因为这类变量会暴露在浏览器端。
-   外部 API 如存在，检查 CORS、可用性和隐私要求。
-   图片、字体、图表资源均正常加载。

## 6. 本地验收

按项目实际脚本执行，例如：

``` bash
npm ci
npm run test
npm run build
```

如果存在
`lint`、`typecheck`，也执行真实脚本。不要执行不存在的命令后仍声称通过。

检查：

-   生产构建成功，`dist/` 正常生成。
-   HTML 引用资源带 `/metro/` 前缀。
-   浏览器控制台无资源 404。
-   首页和主要功能正常。
-   PC 与手机布局正常。
-   LocalStorage 刷新后数据保留。
-   若使用路由，子路由直达和刷新正常。

尽可能使用浏览器打开本地生产预览验证。不能验证的项目必须明确列出。

## 7. 推送到 GitHub

确认 remote、分支、构建、测试、敏感文件检查均完成后，再提交推送。

目标仓库：

`https://github.com/hzh100/metro`

建议按实际情况执行：

``` bash
git add .
git status
git diff --cached
git commit -m "feat: deploy metro commute saving assistant"
git push -u origin <实际默认分支>
```

将占位符替换为仓库真实默认分支。若没有 GitHub
授权，提示我完成安全登录。若因远程已有提交而推送失败，先检查并安全整合，不得强推。

## 8. 启用 GitHub Pages

如果 workflow 已推送，提醒我检查：

1.  打开 https://github.com/hzh100/metro
2.  进入 **Settings → Pages**
3.  在 **Build and deployment → Source** 选择 **GitHub Actions**

如果你没有权限通过受支持方式检查或修改该设置，不要声称已完成，明确告诉我需要手动操作。

然后进入 **Actions** 页面，查看部署 workflow 是否成功。

预期网站：

`https://hzh100.github.io/metro/`

只有在 Actions
部署成功且网站实际可访问后，才报告"已上线"。首次部署可能需要等待一段时间。

## 9. README 更新

在 README 中增加：

-   项目用途和功能。
-   本地安装、启动、构建、测试命令。
-   GitHub 仓库地址。
-   GitHub Pages 网站地址。
-   GitHub Actions 部署方式和日志查看方式。
-   如何修改 Vite base。
-   如何维护年度节假日 JSON。
-   政策规则待核实项。

## 10. 最终汇报

完成后汇报：

1.  GitHub 仓库地址、推送分支、最新 commit。
2.  网站地址、Pages 是否启用、Actions 是否成功。
3.  是否实际打开网站验证。
4.  修改/新增的关键文件。
5.  测试、构建、子路径资源检查结果。
6.  PC/移动端检查结果。
7.  仍需我手动完成的 GitHub 设置或授权。
8.  未解决的问题和政策待核实项。

**最终目标：** 将现有项目安全推送到 `hzh100/metro`，通过 GitHub Actions
自动构建并发布到
`https://hzh100.github.io/metro/`。以后每次推送到默认分支，都能自动更新网站。
