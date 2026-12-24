import type * as All from '@deot/vc-components';

type Exports = typeof All;

// 只在库内或经方法调用使用、没有注册为全局组件的导出；与 desktop.ts、mobile.ts 是否一致由 types.spec.tsx 检查
type Unregistered = 'ColorPickerView'
	| 'Message'
	| 'MessageView'
	| 'MMessage'
	| 'MNoticeView'
	| 'MToast'
	| 'MToastView'
	| 'NoticeView'
	| 'PopoverView'
	| 'PortalView'
	| 'Theme'
	| 'ThemeImage'
	| 'ThemeText'
	| 'ThemeView'
	| 'Toast'
	| 'ToastView';

type ComponentName = Exclude<{
	[K in keyof Exports]: Exports[K] extends new (...args: any[]) => { $props: any } ? K : never;
}[keyof Exports], Unregistered>;

/**
 * createVcPlugin 注册的全部组件，供模板提示使用；Prefix 与 transfromComponentKey 加的前缀一致
 * 	declare module 'vue' {
 * 		interface GlobalComponents extends VcGlobalComponents<'V'> {}
 * 	}
 */
export type VcGlobalComponents<Prefix extends string = ''> = {
	[K in ComponentName as `${Prefix}${K}`]: Exports[K];
};
