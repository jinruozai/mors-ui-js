# 参与开发

使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
npm ci
npx playwright install chromium
npm run dev
```

项目提供原生 JavaScript 模块和对应的 TypeScript 声明。修改公共 API 时，请同时更新对应的 `src/*/index.d.ts`、`docs/app.js` 交互示例与测试。

1. 先检查 [组件索引](docs/api.md) 和 [组合约定](docs/architecture.md)。尺寸、单位和外观通过参数表达。新的业务行为优先由已有控件组合。
2. 新组件按用途放入 `standard`、`game` 或 `editor`，通过对应入口导出。样式使用组件前缀并限制作用域。避免依赖宿主页面的全局选择器和资源。
3. 为图标按钮提供可读标签。覆盖键盘、禁用、取消和窄屏操作。示例中使用安全的文本节点显示外部数据。
4. 提交前执行 `npm run format`、`npm test` 和 `npm run check:package`。后者用真实包检查分层、依赖环、公开符号和独立消费者类型。测试使用 Chromium、Firefox 和 WebKit。交互更新需验证键盘、取消、焦点恢复、窄屏和主题。默认界面文案集中到 `src/standard/locale.js` 并同步 `MessageKey`。设置 `CHROME_PATH` 可指定本地浏览器。
5. 提交界面变更时附上操作路径、前后截图或可复现步骤。请勿提交访问令牌、用户项目数据或未经授权的素材。

本项目使用 [MIT 许可证](LICENSE)。
