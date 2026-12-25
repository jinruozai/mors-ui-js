# Mors UI JS

Framework-free DOM controls for websites, games and engine editors. Native ES modules, TypeScript declarations, no runtime dependencies. [中文](./README.md) · [MIT](./LICENSE)

![Interactive tree example](./docs/preview.png)

## Try the examples

```sh
git clone https://github.com/jinruozai/mors-ui-js.git
cd mors-ui-js
npm run dev
```

Use Node 22 or later. Open [the catalog](http://127.0.0.1:4173/) and press `/` to search by function name. Each control has a live example and a copyable snippet. The catalog labels are in Chinese.

## Install from GitHub

```sh
npm install git+https://github.com/jinruozai/mors-ui-js.git
```

This example uses a bundler that supports CSS imports.

```js
import { panel, vectorInput, toggle } from 'mors-ui-js/standard'
import { fileTree } from 'mors-ui-js/editor'
import 'mors-ui-js/style.css'

const position = vectorInput({
  label: 'Position',
  value: [0, 0],
  step: 1,
  precision: 2,
  onChange: (value, axis) => console.log('preview', value, axis),
  onCommit: (value) => console.log('commit', value),
})

document.body.append(
  panel([
    fileTree({
      label: 'Files',
      expanded: ['root'],
      items: [
        { id: 'root', label: 'Assets', selectable: false, children: [{ id: 'sky', label: 'sky.svg' }] },
      ],
    }),
    position,
    toggle({ label: 'Visible', value: true }),
  ]),
)
```

For a plain HTML page, serve `src/` unchanged, link `./src/style.css` and import from `./src/standard/index.js` using a module script. Components return DOM nodes. No framework mount or global installation is required.

| Entry                                 | Purpose                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| [standard](./src/standard/index.d.ts) | Forms, number scrubbing, vectors, tree navigation, layout, dialogs                  |
| [game](./src/game/index.d.ts)         | Lens tabs, analog stick, abilities, status meter, slide to confirm                  |
| [editor](./src/editor/index.d.ts)     | Scene and file tree adapters, property inspector, console, timeline and node graphs |

The root exports the standard controls plus `standard`, `game` and `editor` namespaces. For partial CSS use `standard.css` first, then the optional `game.css` or `editor.css`. Override `--mors-accent` and other theme variables on a container.

See [the Mors editor](./examples/studio.js) for a shared selection model. Drag a number or axis horizontally, hold Shift for coarse adjustment, Ctrl or Command for precision, or press Escape to cancel. Programmatic `setValue` updates are silent. Trees support keyboard navigation, search, multi-selection, lazy branches and drag-and-drop. Use `virtual: true` for fixed-height rows in large trees and lists.

Try the [profile studio](http://127.0.0.1:4173/examples/design.html) to edit Bézier paths, split or float panels, and switch palettes and language. Dock snapshots now use a split tree with floating bounds. Both legacy and new snapshots can be loaded.

This is a modern browser library. The host supplies file access, persistence and the playback clock. The [component gallery](http://127.0.0.1:4173/examples/studio.html) shows 95 components grouped by Standard (57), Game (5) and Editor (33), followed by styling and extension examples. The [Mors editor](http://127.0.0.1:4173/examples/studio.html#editor) combines the scene viewport, item table, timeline and state graph in a single [fixed workspace](./examples/workbench.js). The MORS menu in the top left returns to the gallery and also opens the [game UI](http://127.0.0.1:4173/examples/studio.html#expedition) and [sound settings](http://127.0.0.1:4173/examples/studio.html#settings).

The [run controls](./examples/run-bar.js) in the 36px header preview the project or current clip using sample animation data. You can pause, restart, stop, use arrow keys in game input mode, switch cameras and run in a separate window. The language selector covers the header, project menu, main panel titles and search hints.

Run `npm ci`, `npx playwright install chromium firefox webkit` and `npm run verify` for formatting, type checking, browser tests and a packed consumer check. Pin tested Git revisions and review the [changelog](./CHANGELOG.md) before upgrading.

### Node editors

[GraphCanvas](http://127.0.0.1:4173/#graphCanvas) uses world-space pixels and stable string IDs. Supply `onConnect` and `onDisconnect` to edit links, then call `setGraph` with the updated document. The [animation state machine](http://127.0.0.1:4173/examples/studio.html#states) uses `stateGraph` with normalized positions and the same underlying canvas. Use `blendTree`, `shaderGraph` or `behaviorTree` to manage acyclic links locally. The host owns execution, history and persistence. See the [graph types](./src/editor/graph.d.ts) for options and callbacks. Call `destroy()` before unmounting a graph.

![Animation state machine](./docs/states.png)

## Native web controls

The [HTML example](./examples/web.html) uses `mors-ui-js/standard.css`.
Import confirmAction from `mors-ui-js/standard` with message, accept and cancel text and an optional destructive flag. Escape declines.
