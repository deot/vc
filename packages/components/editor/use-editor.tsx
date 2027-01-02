/** @jsxImportSource vue */

import { nextTick, ref, shallowRef, inject, computed, watch, onUnmounted, getCurrentInstance, Teleport } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { isEqual } from 'lodash-es';
import { defaults } from './default-options';
import { VcInstance } from '../vc/index';
import { quillProvider } from './provider/quill';
import type { EditorHandle } from './provider/types';
import { useFiles } from './use-files';
import type { EditorFile } from './use-files';
import { Spin } from '../spin';
import type { Props } from './editor-props';
import type { EditorComponents } from './types';
import { resolveEnhancer } from '../upload-picker/utils';
import type { PickerType } from '../upload-picker/types';
import { useLocale } from '../locale';
import { EditorToolbar, EditorPrompt, useFormats, parseToolbar, filterToolbar } from './toolbar';
import { useKeyboardDock } from './toolbar/use-keyboard-dock';
import { EditorMention } from './editor-mention';
import type { PromptMode, ToolbarItem } from './toolbar';
import { getPortalElement } from '../portal/utils';
import { defineEvents } from '../_internal/events';
import type { TreeData } from '../select/utils';
import type { Formats, FormatValue } from './toolbar/utils';

export type Slots = SlotsType<{
	toolbar?: (e: { formats: Formats; format: (name: string, value?: FormatValue, toggle?: boolean) => void; editor: any }) => any;
	extend?: () => any;
}>;

interface Events {
	'update:modelValue': [value: string];
	'input': [payload: { value: string; editor: any }];
	'change': [payload: { value: string; editor: any }];
	'focus': [payload: { value: string; editor: any }];
	'blur': [payload: { value: string; editor: any }];
	'ready': [payload: { instance: any; dependencies: Record<string, any> }];
	'mention-select': [payload: { value: string; item: TreeData; prefix: string; editor: any }];
}

export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'input': null,
	'change': null,
	'focus': null,
	'blur': null,
	'ready': null,
	'mention-select': null
});

/**
 * Editor 与 MEditor 共用的状态与渲染
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param context.emit ~
 * @param context.expose ~
 * @param options ~
 * @param options.mobile 移动端（MEditor）：根节点加标记类 vcm-editor，工具栏单行横向滚动、选择项用动作面板，可停靠在键盘上方
 * @param options.components 移动端替换的组件（动作面板、弹出层、输入框、按钮、图片预览）
 * @returns render
 */
export const useEditor = (
	props: Props,
	{ slots, emit, expose }: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean; components?: EditorComponents } = {}
) => {
	const mobile = !!options.mobile;
	const { t } = useLocale();
	const instance = getCurrentInstance();
	const formItem = inject<any>('vc-form-item', {});
	const prompt = ref<any>();
	const mention = ref<any>();
	const isFocused = ref(false);
	const holder = ref<HTMLElement>();
	const root = ref<HTMLElement>();
	const content = ref<HTMLElement>();
	// 编辑区容器的 key：重建时换成新的空节点
	const version = ref(0);

	const handle = shallowRef<EditorHandle>();
	const editor = computed<any>(() => handle.value?.instance);
	// 编辑器的当前内容；不需要驱动渲染
	let currentValue = props.modelValue || '';

	const currentOptions = computed<typeof defaults>(() => {
		const baseOptions = VcInstance.options?.Editor?.options || {};
		return {
			...defaults,
			placeholder: t('vc.Editor.placeholder'),
			...baseOptions,
			...props.options,
			modules: { ...baseOptions.modules, ...props.options?.modules }
		};
	});
	// 模板里内联的 options 每次渲染都是新对象：工具没变就沿用原来的，工具栏不必更新
	const groups = computed<ToolbarItem[][]>((previous) => {
		const next = filterToolbar(parseToolbar(currentOptions.value.toolbar), handle.value?.supports);
		return isEqual(previous, next) ? previous! : next;
	});

	const { loadingCount, insertFile, uploadFile, listeners } = useFiles(props, handle, options.components);
	const { formats, format, refresh: refreshFormats } = useFormats(handle, () => props.disabled);

	// 聚焦时停在虚拟键盘上方：只在移动端生效
	const isDocked = computed(() => mobile && props.toolbarPlacement === 'keyboard' && isFocused.value && !props.disabled);
	const toolbar = ref<{ $el: HTMLElement }>();
	const dock = useKeyboardDock({ active: isDocked, holder, editor: handle, getToolbar: () => toolbar.value?.$el });

	const handleMentionSelect = (...args: Events['mention-select']) => emit('mention-select', ...args);

	const getProvider = () => props.provider || VcInstance.options.Editor?.provider || quillProvider;
	const getInfo = () => ({ value: currentValue, editor: editor.value });

	const handleChange = () => {
		currentValue = handle.value!.getValue();

		emit('update:modelValue', currentValue);
		emit('input', getInfo());
		emit('change', getInfo());
		formItem.change?.(currentValue);
	};

	// 创建的序号：销毁或重建时递增，使进行中的创建作废
	let creating = 0;
	let off: (() => void) | undefined;

	const create = async () => {
		const id = ++creating;
		const initial = { value: currentValue, disabled: props.disabled, placeholder: currentOptions.value.placeholder };
		const target = await getProvider()({
			el: content.value!,
			value: initial.value,
			options: currentOptions.value,
			disabled: initial.disabled,
			register: props.register
		});

		// 创建期间已卸载或重建：作废
		if (id !== creating) {
			target.destroy();
			return;
		}

		// 创建期间的变化
		initial.disabled !== props.disabled && target.setDisabled(props.disabled);
		initial.placeholder !== currentOptions.value.placeholder && target.setPlaceholder?.(currentOptions.value.placeholder ?? '');

		handle.value = target;
		off = target.on('change', handleChange);
		initial.value !== currentValue && target.setValue(currentValue);

		// 每次创建实例都通知（含切换 provider），避免外部持有已销毁的实例
		await nextTick();
		handle.value === target && emit('ready', { instance: target.instance, dependencies: target.dependencies });
	};

	const destroy = () => {
		creating++;
		off?.();
		off = undefined;
		const target = handle.value;
		handle.value = undefined;
		isFocused.value = false;
		target?.destroy();
	};

	// 有了新的空容器就创建：挂载后，以及切换 provider 后（保留当前内容）
	watch(content, el => el && create(), { flush: 'post' });
	watch(() => props.provider, () => {
		destroy();
		version.value++;
	});
	watch(() => currentOptions.value.placeholder, v => handle.value?.setPlaceholder?.(v ?? ''));
	watch(() => props.disabled, v => handle.value?.setDisabled(v));
	watch(
		() => props.modelValue,
		(v) => {
			const next = v || '';
			if (next === currentValue) return;
			currentValue = next;
			handle.value?.setValue(next);
		}
	);

	const handlePrompt = (mode: PromptMode) => prompt.value?.open(mode);

	// Ctrl / Cmd + K 编辑链接
	const handleKeydown = (e: KeyboardEvent) => {
		const isShortcut = /Mac|iPhone|iPad/i.test(navigator.platform) ? e.metaKey : e.ctrlKey;
		if (!isShortcut || e.shiftKey || e.altKey || e.key?.toLowerCase() !== 'k') return;
		e.preventDefault();
		e.stopPropagation();
		handlePrompt('link');
	};

	// 没有选中内容时用快捷键切换格式（如 Ctrl + B）：内容与选区都没变，不会有通知；冒泡到这里时编辑器已处理完
	const handleShortcut = (e: KeyboardEvent) => {
		(e.ctrlKey || e.metaKey) && refreshFormats();
	};

	// 只在聚焦状态切换时发出事件：光标在编辑区内移动、窗口失去焦点（activeElement 不变）都不算
	const handleFocusin = () => {
		if (isFocused.value || !handle.value) return;
		isFocused.value = true;
		emit('focus', getInfo());
	};
	const handleFocusout = (e: FocusEvent) => {
		const container = e.currentTarget as HTMLElement;
		if (!isFocused.value || container.contains(e.relatedTarget as Node) || container.contains(document.activeElement)) return;
		isFocused.value = false;
		emit('blur', getInfo());
		formItem.blur?.(currentValue);
	};

	// scroll 不冒泡，在捕获阶段监听编辑区内的滚动
	const handleScroll = () => {
		prompt.value?.handleScroll();
		mention.value?.handleScroll();
	};

	const handleUpload = async (type: PickerType) => {
		if (props.disabled) return;
		const enhancer = resolveEnhancer(props.enhancer, VcInstance.options.Editor?.enhancer, VcInstance.options.UploadPicker?.enhancer);
		// 与 UploadPicker 的 enhancer 同一签名：每次只选一种类型
		if (await enhancer?.({ instance: instance!, type, types: [type], mobile })) return;
		// 默认上传
		uploadFile(type);
	};

	const handleAction = (name: 'undo' | 'redo') => {
		!props.disabled && handle.value?.[name]();
	};

	onUnmounted(destroy);
	expose({
		editor,
		// 跟 upload-picker 对外暴露的增加方法保持同名（给enhancer）
		add: (source: EditorFile[] = []) => source.forEach(insertFile)
	});

	const renderToolbar = () => {
		const vnode = (
			<EditorToolbar
				ref={toolbar}
				class={{ 'is-docked': isDocked.value }}
				groups={groups.value}
				formats={formats.value}
				disabled={props.disabled}
				mobile={mobile}
				components={options.components}
				style={dock.style.value}
				onFormat={format}
				onUpload={handleUpload}
				onAction={handleAction}
				onPrompt={handlePrompt}
				extend={slots.extend}
			/>
		);
		// 可能停靠（移动端 keyboard）时才包 Teleport：停靠时移到弹层挂载点（Portal.element，缺省 body）。fixed 的工具栏留在编辑器里会受祖先限制——
		// 根节点（isolation）或弹出层等祖先形成的层叠上下文让它被后面的内容盖住，有 transform 的祖先还会让 fixed 改以它为参照
		return mobile && props.toolbarPlacement === 'keyboard'
			? (<Teleport to={getPortalElement()} disabled={!isDocked.value}>{ vnode }</Teleport>)
			: vnode;
	};

	return () => {
		return (
			<div ref={root} class={[mobile ? 'vc-editor vcm-editor' : 'vc-editor', { 'is-disabled': props.disabled }]}>
				<div
					ref={holder}
					class={['vc-editor__toolbar-holder', { 'is-docked': isDocked.value }]}
					style={isDocked.value ? { height: `${dock.height.value}px` } : undefined}
				>
					{
						slots.toolbar
							? slots.toolbar({ formats: formats.value, format, editor: editor.value })
							: handle.value && renderToolbar()
					}
				</div>
				<div
					key={version.value}
					ref={content}
					class="vc-editor__content"
					{...{ ...listeners, onKeydownCapture: handleKeydown, onScrollCapture: handleScroll }}
					onKeydown={handleShortcut}
					onFocusin={handleFocusin}
					onFocusout={handleFocusout}
				/>
				{
					handle.value && (
						<EditorPrompt
							ref={prompt}
							editor={handle.value}
							root={root.value}
							disabled={props.disabled}
							mobile={mobile}
							components={options.components}
						/>
					)
				}
				<div
					vShow={loadingCount.value > 0}
					class="vc-editor__spin"
				>
					<Spin />
				</div>
				{
					// 提及：只在开启时挂载（监听编辑器的变化、键盘与弹层）
					props.mentionOptions && handle.value?.getLine && (
						<EditorMention
							ref={mention}
							editor={handle.value}
							root={root.value}
							options={props.mentionOptions}
							disabled={props.disabled}
							focused={isFocused.value}
							mobile={mobile}
							components={options.components}
							onSelect={handleMentionSelect}
						/>
					)
				}
			</div>
		);
	};
};
