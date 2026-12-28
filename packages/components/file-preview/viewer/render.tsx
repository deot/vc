/** @jsxImportSource vue */

import type { ComponentInternalInstance, VNode } from 'vue';
import { Icon } from '../../icon';
import type { Translator } from '../../locale';
import { VcInstance } from '../../vc';
import { AudioSlide } from './audio-slide';
import { FileSlide } from './file-slide';
import type { FileSlideExposed } from './file-slide';
import { ImageSlide } from './image-slide';
import type { ImageSlideExposed } from './image-slide';
import type { Slide, Stage } from './use-stage';
import type { thumbnailOf } from './utils';
import { VideoSlide } from './video-slide';

/**
 * 查看器与 FilePreviewView 共用的渲染：舞台上的各页、图片与文件的工具按钮
 * 写成渲染函数，不额外创建组件实例；类名前缀 block 由调用方传入
 */

export interface ToolOptions {
	block: string;
	name: string;
	icon: string;
	label: string;
	disabled?: boolean;
	onClick?: () => void;
	// 传入时为链接，在新窗口打开；download 为下载的文件名
	href?: string;
	download?: string;
}

/**
 * 一个图标按钮或图标链接
 * @param options ~
 * @returns VNode
 */
export const renderTool = (options: ToolOptions) => {
	const { block, name, icon, label, disabled, onClick, href, download } = options;
	const classes = [`${block}__tool`, `${block}__${name}`];
	if (href) {
		return (
			<a class={classes} href={href} download={download} target="_blank" rel="noopener noreferrer" title={label} aria-label={label}>
				<Icon type={icon} />
			</a>
		);
	}
	return (
		<button type="button" class={classes} title={label} aria-label={label} disabled={disabled} onClick={onClick}>
			<Icon type={icon} />
		</button>
	);
};

/**
 * 图片：旋转、缩小、放大
 * @param block 类名前缀
 * @param image 当前图片页，还没就位时为空，缩放按钮禁用
 * @param t 取文案
 * @param ratio 缩小与放大之间的内容，如当前倍率
 * @returns VNode
 */
export const renderImageTools = (block: string, image: ImageSlideExposed | undefined, t: Translator, ratio?: VNode) => {
	const tool = (name: string, label: string, onClick: () => void, disabled = false) => (
		renderTool({ block, name, icon: name, label, onClick, disabled })
	);
	return (
		<div class={`${block}__cluster`}>
			{tool('rotate-left', t('vc.FilePreview.rotateLeft'), () => image?.rotateBy(-90))}
			{tool('rotate-right', t('vc.FilePreview.rotateRight'), () => image?.rotateBy(90))}
			<span class={`${block}__split`} aria-hidden="true" />
			{tool('zoom-out', t('vc.FilePreview.zoomOut'), () => image?.zoomOut(), !image?.canZoomOut)}
			{ratio}
			{tool('zoom-in', t('vc.FilePreview.zoomIn'), () => image?.zoomIn(), !image?.canZoomIn)}
		</div>
	);
};

/**
 * 有内嵌预览的文件：新窗口打开、下载，位置同图片的旋转、缩放
 * @param block 类名前缀
 * @param file 当前文件页
 * @param name 下载的文件名
 * @param t 取文案
 * @returns VNode
 */
export const renderFileTools = (block: string, file: FileSlideExposed, name: string, t: Translator) => (
	<div class={`${block}__cluster`}>
		{ file.openUrl && renderTool({ block, name: 'open', icon: 'export', label: t('vc.FilePreview.open'), href: file.openUrl }) }
		{
			file.downloadUrl && renderTool({
				block,
				name: 'download',
				icon: 'download',
				label: t('vc.FilePreview.download'),
				href: file.downloadUrl,
				download: name
			})
		}
	</div>
);

export interface StageRenderOptions {
	block: string;
	// 全局 renderSlide 的参数
	instance: ComponentInternalInstance | null;
	close: () => void;
	mobile?: boolean;
	// 大图解码前垫在下面的缩略图
	placeholderOf?: (slide: Slide) => ReturnType<typeof thumbnailOf>;
	// 内置页的外层，如开合动画
	wrap?: (slide: Slide, content: VNode) => VNode;
	listeners?: Record<string, unknown>;
}

const renderContent = (stage: Stage, slide: Slide, options: StageRenderOptions) => {
	const { row } = slide;
	const { fit, max, min } = stage.imageOptions.value;
	const setContent = (vm: unknown) => stage.register(slide.key, vm);
	if (row.type === 'image') {
		return (
			<ImageSlide
				ref={setContent}
				row={row}
				active={slide.isActive}
				fit={fit}
				max={max}
				min={min}
				viewport={stage.viewport.value}
				placeholder={options.placeholderOf?.(slide)}
			/>
		);
	}
	if (row.type === 'video') return <VideoSlide row={row} active={slide.isActive} />;
	if (row.type === 'audio') return <AudioSlide row={row} active={slide.isActive} />;
	return <FileSlide ref={setContent} row={row} active={slide.isActive} mobile={options.mobile} />;
};

// 全局 renderSlide 返回 VNode 时替换该页，返回 false 或空值时用内置页
const renderSlide = (stage: Stage, slide: Slide, options: StageRenderOptions) => {
	const render = VcInstance.options.FilePreview?.renderSlide;
	const { row } = slide;
	const custom = typeof render === 'function' && render({
		type: row.type,
		row,
		index: slide.index,
		active: slide.isActive,
		close: options.close,
		instance: options.instance,
		mobile: !!options.mobile
	});
	if (custom) return custom as VNode;
	const content = renderContent(stage, slide, options);
	return options.wrap ? options.wrap(slide, content) : content;
};

/**
 * 舞台与挂着的各页，样式见 _stage.scss
 * @param stage useStage 的返回值
 * @param options ~
 * @returns VNode
 */
export const renderStage = (stage: Stage, options: StageRenderOptions) => {
	const { block, listeners = stage.listeners } = options;
	return (
		<div
			ref={stage.element}
			class={[`${block}__stage`, { 'is-sliding': stage.isSliding.value }]}
			style={stage.stageStyle.value}
			{...listeners}
		>
			{
				stage.slides.value.map(slide => (
					<div
						key={slide.key}
						class={[`${block}__slide`, { 'is-active': slide.isActive, 'is-hidden': slide.isHidden }]}
						data-index={slide.index}
						style={slide.style}
					>
						{renderSlide(stage, slide, options)}
					</div>
				))
			}
		</div>
	);
};
