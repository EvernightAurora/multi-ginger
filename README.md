# 多生姜摇摆生成器（GitHub Pages）

这是一个纯前端网页工具：上传图片后，可叠加多个“生姜动效”图层（每层可单独移动、缩放、透明度、相位、混合模式），并导出 GIF。

## 在线访问（GitHub Pages）

仓库开启 GitHub Pages 后即可通过：

- `https://<你的用户名>.github.io/<仓库名>/` 访问（项目页）
- 或 `https://<你的用户名>.github.io/` 访问（仓库名为 `<你的用户名>.github.io` 的根域名页）

## 本地运行

双击 `start_local_server.bat`，然后在浏览器打开：

- `http://127.0.0.1:8765/`

## 目录结构

- `index.html`：页面
- `main.js`：逻辑
- `style.css`：样式
- `gif.js` / `gif.worker.js`：GIF 导出依赖
- `assets/frames/`：生姜动效帧素材

