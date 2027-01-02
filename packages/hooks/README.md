# @deot/vc-hooks

`@deot/vc-hooks` 提供组件库内部和应用侧可复用的 Vue 组合式工具。

## 安装

```bash
pnpm add @deot/vc-hooks vue
```

## 导出

- `getInstance`
- `useAttrs`
- `useControlled(props, key, nullable?)`：可受控的状态，传了属性时以属性为准，没传时由组件自己记录；返回 `{ current, set }`，`set` 在受控时不处理，由调用方 `emit` 请求修改。`undefined` 也是有效的值时 `nullable` 传 `true`
- `useDrag`
- `useGesture`
- `useHydrating()`：服务端渲染与水合的首次渲染为 `true`，挂载后变为 `false`；普通的客户端渲染始终为 `false`。用于服务端给不出的内容（依赖浏览器环境），避免水合不一致
- `useKeyboard`
- `useRem(options?)`：750 稿上 1 个单位当前的 px（即 `--vc-rem` 的计算值），只读 `ref`，随视口、封顶宽度与业务注入的 `--rem` 变化；用于在 JS 里把 750 稿长度算成 px。`options.element`（元素或选择器，默认 body）指定探针的挂载点，读数取该处继承到的 `--vc-rem`，同一挂载点的使用者共用一个探针；组件库内部传入弹层挂载点 `VcInstance.options.Portal.element`，局部改写了 `--vc-rem` 的区域也能量对。依赖 `@deot/helper`（可选的 peer 依赖），需要组件库的样式已加载
- `useScrollbar`：打开浮层时锁定页面滚动（`body` 的 `overflow`）
- `useScrollContain`：浮层内触摸滚动不外溢（滚动区域照常滚动，滚到边界或在遮罩上拖动时页面不随之滚动），调用方可接管手势（`claim`）实现滑动关闭等；接管时也响应鼠标拖动（桌面端）
- `useUid(prefix)`：渲染到节点上的唯一标识（`id`、`aria-labelledby` 等），服务端与水合时两端一致；只在 `setup` 或 props 的默认值函数中调用

这些能力也会从聚合包 `@deot/vc` 重新导出。
