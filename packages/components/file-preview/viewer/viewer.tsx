/** @jsxImportSource vue */

import { computed, defineComponent, Fragment } from 'vue';
import type { VNode } from 'vue';
import { toRem } from '@deot/vc-shared';
import { Spin } from '../../spin';
import { useLocale } from '../../locale';
import { props as viewerProps } from './viewer-props';
import { renderFileTools, renderImageTools, renderStage, renderTool } from './render';
import { useViewer } from './use-viewer';
import type { Slide } from './use-stage';
import { Reveal } from './reveal';
import { defineEvents } from '../../_internal/events';

interface Events {
	'portal-fulfilled': [];
}

const emits = defineEvents<Events>({ 'portal-fulfilled': null });

const COMPONENT_NAME = 'vc-file-viewer';

export const FileViewer = defineComponent({
	name: COMPONENT_NAME,
	props: viewerProps,
	emits,
	setup(props, { emit }) {
		const { t } = useLocale();
		const viewer = useViewer(props, () => emit('portal-fulfilled'));
		const { stage } = viewer;
		const closeSlide = () => {
			void viewer.close();
		};
		// 移动端的文件名与按钮在文件页里
		const framed = computed(() => (!props.mobile && stage.activeFile.value?.hasFrame ? stage.activeFile.value : null));
		const name = computed(() => stage.row.value?.name || '');

		const wrap = (slide: Slide, content: VNode) => (
			<Reveal
				ref={(vm: unknown) => viewer.registerReveal(slide.key, vm)}
				animated={viewer.isAnimated(slide.index)}
				viewport={stage.viewport.value}
				triggerElement={viewer.triggerElementOf(slide.index)}
				onAnimate={viewer.handleAnimate}
				onWait={viewer.handleWait}
			>
				{content}
			</Reveal>
		);

		const tool = (type: 'prev' | 'next' | 'close', icon: string, onClick: () => void) => (
			renderTool({ block: COMPONENT_NAME, name: type, icon, label: t(`vc.FilePreview.${type}`), onClick })
		);

		// 切换、旋转、缩放、打开与下载按钮；移动端不渲染，由手势完成（双击与捏合缩放、左右滑切换）
		const renderTools = () => (
			<Fragment>
				{ stage.hasPrev.value && tool('prev', 'left', () => void stage.go(-1)) }
				{ stage.hasNext.value && tool('next', 'right', () => void stage.go(1)) }
				{ stage.row.value?.type === 'image' && renderImageTools(COMPONENT_NAME, stage.activeImage.value, t) }
				{ framed.value && renderFileTools(COMPONENT_NAME, framed.value, name.value, t) }
			</Fragment>
		);

		return () => {
			return (
				<div ref={viewer.root} class={viewer.classes.value} {...viewer.dialog.getAttrs(undefined).panel}>
					<div class="vc-file-viewer__bg" style={viewer.bgStyle.value} />
					{ viewer.isLoading.value && <Spin class="vc-file-viewer__loading" size={props.mobile ? toRem(56) : 32} /> }
					{
						renderStage(stage, {
							block: COMPONENT_NAME,
							instance: props.instance ?? null,
							close: closeSlide,
							mobile: props.mobile,
							placeholderOf: viewer.placeholderOf,
							wrap
						})
					}
					<div class="vc-file-viewer__bar">
						<div class="vc-file-viewer__head">
							<div class="vc-file-viewer__counter" aria-live="polite">{`${stage.current.value + 1} / ${stage.count.value}`}</div>
							{ framed.value && <div class="vc-file-viewer__name" title={name.value}>{name.value}</div> }
						</div>
						{ !props.mobile && renderTools() }
						{ tool('close', 'close', closeSlide) }
					</div>
				</div>
			);
		};
	}
});
