# 参与开发

使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
npm ci
npx playwright install chromium firefox webkit
npm run dev
```

项目提供原生 JavaScript 模块和对应的 TypeScript 声明。修改公共 API 时，请同时更新对应的 `src/*/index.d.ts`、`docs/app.js` 交互示例与测试。

1. 先检查 [组件索引](docs/api.md) 和 [组合约定](docs/architecture.md)。尺寸、单位和外观通过参数表达。新的业务行为优先由已有控件组合。
2. 新组件按用途放入 `standard`、`game` 或 `editor`，通过对应入口导出。样式使用组件前缀并限制作用域。避免依赖宿主页面的全局选择器和资源。
3. 为图标按钮提供可读标签。覆盖键盘、禁用、取消和窄屏操作。示例中使用安全的文本节点显示外部数据。
4. 提交前执行 `npm run verify`。需要修正格式时运行 `npm run format`。每个公开函数至少在 `tests/usage.ts` 中写一个真实调用，重点约束泛型推导、回调参数和返回值。发布包检查从独立消费者验证依赖方向、循环、符号和类型。测试使用 Chromium、Firefox 和 WebKit。交互更新需验证键盘、取消、焦点恢复、窄屏和主题。默认界面文案集中到 `src/standard/locale.js` 并同步 `MessageKey`。设置 `CHROME_PATH` 可指定本地浏览器。
5. 提交界面变更时附上操作路径、前后截图或可复现步骤。请勿提交访问令牌、用户项目数据或未经授权的素材。

本项目使用 [MIT 许可证](LICENSE)。

## 发布包检查

- 在 `tests/usage.ts` 覆盖导出函数，并为返回控件的方法、重载和非法参数写有代表性的用例。浏览器测试单独验证运行时方法与销毁行为。
- 所有库样式都应能从 `src/style.css` 到达。分层入口使用带引号的相对路径或 `url(...)` 静态导入。包检查从真实归档核对入口、路径大小写、依赖方向、循环和未被引用的样式。

## 版本与发布

- 在 0.x 阶段，兼容修复升级补丁号。新能力和不兼容变更升级次版本号。不兼容项在 `CHANGELOG.md` 单列迁移方式。到 1.0 后，不兼容变更升级主版本号。
- 在发布提交中用 `npm version <patch|minor|major> --no-git-tag-version` 同步清单与锁文件，补充同版本变更记录。执行 `npm run verify`，核对 `npm pack --dry-run` 的文件列表和体积。
- 确认发布后，在通过 CI 的确切提交上创建并推送 `v<版本号>` 标签。已发布标签保持不变。标签 CI 检查版本一致性，不自动发布到 npm。依赖方使用已验证的标签或提交 SHA，并保留锁文件。
