import { camelize, toHandlerKey } from 'vue';

type Camelize<S extends string> = S extends `${infer Head}-${infer Tail}` ? `${Head}${Capitalize<Camelize<Tail>>}` : S;

/**
 * 事件表：键为事件名，值为参数元组
 */
export type EventMap<T> = { [K in keyof T]: any[] };

/**
 * 组件的 emits 选项：带连字符的事件另有一份驼峰键，TSX 里可以写 onVisibleChange（Vue 运行时两种都认）
 */
export type EventOptions<T extends EventMap<T>> = {
	[K in keyof T]: (...args: T[K]) => any;
} & {
	[K in keyof T as K extends string ? Camelize<K> : never]: (...args: T[K]) => any;
};

/**
 * 声明带参数类型的 emits；漏写、多写事件名时类型报错
 * 	interface Events { change: [value: string] }
 * 	emits: defineEvents<Events>({ change: null })
 * @param names 事件名，值固定为 null（不做运行时校验）
 * @returns 原对象
 */
/* @__NO_SIDE_EFFECTS__ */
export const defineEvents = <T extends EventMap<T>>(names: { [K in keyof T]: null }) => names as unknown as EventOptions<T>;

/**
 * 事件名可以是联合类型的 emit（Vue 的 emit 是逐个事件的重载，不接受联合类型）
 * 	const emit: EventEmit<Events> = context.emit;
 */
export type EventEmit<T extends EventMap<T>> = <K extends keyof T>(event: K, ...args: T[K]) => void;

/**
 * 把一组事件原样转发出去的监听，展开到内层组件上
 * @param names 事件名
 * @param emit 外层组件的 emit
 * @returns 监听，键为 onXxx
 */
export const forwardEvents = (names: string[], emit: (event: any, ...args: any[]) => void) => Object.fromEntries(
	names.map(name => [toHandlerKey(camelize(name)), (...args: any[]) => emit(name, ...args)])
);
