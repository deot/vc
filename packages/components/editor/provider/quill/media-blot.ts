import type Quill from 'quill';
import type { Parchment } from 'quill';

const VIDEO_NAME = 'formats/vc/video';
const AUDIO_NAME = 'formats/vc/audio';

/**
 * 音视频：独占一行的 <video>、<audio>
 * @param QuillClass Quill 构造器
 */
export const registerMediaBlots = (QuillClass: typeof Quill) => {
	if (QuillClass.imports[VIDEO_NAME]) return;
	const BlockEmbed = QuillClass.import('blots/block/embed') as typeof Parchment.EmbedBlot;

	class MediaBlot extends BlockEmbed {
		static create(value: any) {
			const node = super.create() as any;
			node.setAttribute('src', value.src ?? value.url ?? ''); // url：旧版本保存的 Delta
			node.setAttribute('controls', value.controls || 'controls');
			node.setAttribute('width', value.width || 'auto');
			node.setAttribute('height', value.height || 'auto');
			node.setAttribute('style', value.style || 'max-width: 100%');
			return node;
		}
	}

	class AudioBlot extends MediaBlot {
		static blotName = 'vc/audio';

		static tagName = 'audio';

		static value(node: any) {
			return {
				src: node.getAttribute('src'),
			};
		}
	}

	class VideoBlot extends MediaBlot {
		static blotName = 'vc/video';

		static tagName = 'video';

		static create(value: any) {
			const node = super.create(value);
			node.setAttribute('webkit-playsinline', true);
			node.setAttribute('playsinline', true);
			node.setAttribute('x5-playsinline', true);
			value.poster && node.setAttribute('poster', value.poster);
			return node;
		}

		static value(node: any) {
			return {
				src: node.getAttribute('src'),
				controls: node.getAttribute('controls'),
				width: node.getAttribute('width'),
				height: node.getAttribute('height'),
				style: node.getAttribute('style'),
				poster: node.getAttribute('poster'),
			};
		}
	}

	QuillClass.register({
		[VIDEO_NAME]: VideoBlot,
		[AUDIO_NAME]: AudioBlot
	});
};
