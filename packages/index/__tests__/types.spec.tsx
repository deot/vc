/** @jsxImportSource vue */

// 类型用例：断言由 npm run typecheck 检查，运行时只确认能够渲染
import type { VNode } from 'vue';
import type { VcGlobalComponents } from '@deot/vc';
import { Button, FloatButton, Input, InputNumber, MPicker, Popover, Select, Slider, Table, TableColumn, Tag, Tree, Upload } from '@deot/vc';
import type { TableCellEventPayload } from '../../components/table/types';
import type { TreeCheckPayload } from '../../components/tree/types';
import type { UploadFile } from '../../components/upload/types';
import type { DesktopComponents } from '../src/desktop';
import type { MobileComponents } from '../src/mobile';

type Props<T extends new (...args: any[]) => any> = InstanceType<T>['$props'];
type Slots<T extends new (...args: any[]) => any> = InstanceType<T>['$slots'];
// 事件监听的参数
type Args<T> = NonNullable<T> extends (...args: infer A) => any ? A : never;
// 插槽的参数
type Scope<T> = Args<T>[0];

describe('types', () => {
	it('事件的参数', () => {
		expectTypeOf<Args<Props<typeof Tag>['onClose']>>().toEqualTypeOf<[e: MouseEvent, value: string | number | boolean | undefined]>();
		expectTypeOf<Args<Props<typeof Input>['onChange']>>().toEqualTypeOf<[value: string, e?: Event]>();
		expectTypeOf<Args<Props<typeof Input>['onEnter']>>().toEqualTypeOf<[e: KeyboardEvent]>();
		expectTypeOf<Args<Props<typeof InputNumber>['onChange']>>().toEqualTypeOf<[value: string | number, e?: Event]>();
		expectTypeOf<Args<Props<typeof Slider>['onAfterChange']>[0]>().toEqualTypeOf<number | number[]>();
		expectTypeOf<Args<Props<typeof Select>['onChange']>>().toEqualTypeOf<[value: any, labels: string[]]>();
		expectTypeOf<Args<Props<typeof Table>['onRowClick']>>().toEqualTypeOf<[payload: TableCellEventPayload]>();
		expectTypeOf<Args<Props<typeof Tree>['onCheck']>>().toEqualTypeOf<[payload: TreeCheckPayload]>();
		expectTypeOf<Args<Props<typeof MPicker>['onVisibleChange']>>().toEqualTypeOf<[visible: boolean]>();
		expectTypeOf<Args<Props<typeof Upload>['onFileStart']>>().toEqualTypeOf<[payload: { file: UploadFile }]>();
	});

	it('带连字符的事件，短横线与驼峰写法都可用', () => {
		type PopoverProps = Props<typeof Popover>;
		expectTypeOf<Args<PopoverProps['onVisibleChange']>>().toEqualTypeOf<[visible: boolean]>();
		expectTypeOf<Args<PopoverProps['onVisible-change']>>().toEqualTypeOf<[visible: boolean]>();

		const nodes: VNode[] = [
			<Popover onVisibleChange={visible => expectTypeOf(visible).toEqualTypeOf<boolean>()} />,
			// @ts-expect-error 参数类型不符
			<Popover onVisibleChange={(visible: string) => visible} />,
			// @ts-expect-error 没有这个事件
			<Popover onVisibleChanged={() => {}} />
		];
		expect(nodes).toHaveLength(3);
	});

	it('插槽的参数', () => {
		expectTypeOf<Scope<Slots<typeof Button>['icon']>>().toEqualTypeOf<{ hover: boolean }>();
		expectTypeOf<Scope<Slots<typeof FloatButton>['default']>>().toEqualTypeOf<{ dragging: boolean }>();
		expectTypeOf<Scope<Slots<typeof Select>['option']>['store']['checked']>().toEqualTypeOf<boolean>();
		expectTypeOf<Scope<Slots<typeof TableColumn>['default']>['row']>().toBeAny();
		expectTypeOf<Scope<Slots<typeof TableColumn>['default']>['rowIndex']>().toEqualTypeOf<number>();
		expectTypeOf<keyof Slots<typeof Popover>>().toEqualTypeOf<'default' | 'content' | 'header' | 'footer'>();
	});

	it('全局组件与注册的组件一致，可以加前缀', () => {
		type Registered = keyof typeof DesktopComponents | keyof typeof MobileComponents;
		expectTypeOf<keyof VcGlobalComponents>().toEqualTypeOf<Registered>();
		expectTypeOf<keyof VcGlobalComponents<'V'>>().toEqualTypeOf<`V${Registered}`>();
		expectTypeOf<VcGlobalComponents<'V'>['VButton']>().toEqualTypeOf<typeof Button>();
	});
});
