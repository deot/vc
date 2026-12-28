/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { Scroller } from '../../scroller';
import { useLocale } from '../../locale';
import { renderRowContent } from '../item';
import { renderFileTools, renderImageTools, renderStage, renderTool } from '../viewer/render';
import { props as filePreviewViewProps } from './file-preview-view-props';
import { emits, useFilePreviewView } from './use-file-preview-view';

const COMPONENT_NAME = 'vc-file-preview-view';

export const FilePreviewView = defineComponent({
	name: COMPONENT_NAME,
	props: filePreviewViewProps,
	emits,
	setup(props, context) {
		const { t } = useLocale();
		const view = useFilePreviewView(props, context);
		const { stage, data, instance } = view;
		const block = COMPONENT_NAME;

		// 小橱窗：图片、视频为缩略图，其余为扩展名标记，当前项另外显示名称
		const renderItems = () => data.value.map((row, index) => {
			const isActive = index === stage.current.value;
			return (
				<button
					key={index}
					type="button"
					class={[`${block}__item`, `is-${row.type}`, { 'is-active': isActive }]}
					title={row.name}
					aria-label={row.name}
					aria-current={isActive || void 0}
					onClick={() => view.change(index)}
				>
					{renderRowContent(row)}
				</button>
			);
		});

		const renderImage = () => {
			const image = stage.activeImage.value;
			return renderImageTools(block, image, t, (
				<button
					type="button"
					class={`${block}__ratio`}
					title={t('vc.FilePreview.resetZoom')}
					aria-label={t('vc.FilePreview.resetZoom')}
					disabled={!image}
					onClick={() => image?.reset(true)}
				>
					{`${Math.round((image?.ratio ?? 1) * 100)}%`}
				</button>
			));
		};

		const renderTools = () => {
			const row = stage.row.value!;
			const file = stage.activeFile.value;
			const isFullscreen = view.isFullscreen.value;
			return (
				<div class={`${block}__tools`}>
					{ row.type === 'image' && renderImage() }
					{ file?.hasFrame && renderFileTools(block, file, row.name, t) }
					{
						(isFullscreen || props.fullscreen !== false) && renderTool({
							block,
							name: 'fullscreen',
							icon: isFullscreen ? 'fullscreen-exit' : 'fullscreen',
							label: t(isFullscreen ? 'vc.FilePreview.exitFullscreen' : 'vc.FilePreview.fullscreen'),
							onClick: view.toggleFullscreen
						})
					}
				</div>
			);
		};

		return () => (
			<div
				ref={view.root}
				class={[block, { 'is-zoomed': stage.activeImage.value?.isZoomed }]}
			>
				{
					data.value.length > 0 && (
						<div class={`${block}__bar`}>
							{
								data.value.length > 1
									? (
											<Scroller
												ref={view.scroller}
												class={`${block}__list`}
												contentClass={`${block}__nav vc-file-items is-row-small`}
												axis="x"
												native={false}
												showBar={false}
												fade
											>
												{{ default: renderItems, $stable: true }}
											</Scroller>
										)
									: <div class={`${block}__name`} title={data.value[0].name}>{data.value[0].name}</div>
							}
							{ renderTools() }
						</div>
					)
				}
				<div ref={view.body} class={`${block}__body`}>
					{
						renderStage(stage, {
							block,
							instance,
							close: () => {},
							listeners: view.listeners.value
						})
					}
				</div>
			</div>
		);
	}
});
