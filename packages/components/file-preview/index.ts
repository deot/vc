import { FilePreview as FilePreview$ } from './file-preview.tsx';
import { ImagePreview } from './image-preview';
import { open } from './open';
import { FilePreviewView } from './view/file-preview-view.tsx';
import './item/style.scss';
import './style.scss';
import './view/style.scss';

export const FilePreview = Object.assign(FilePreview$, { open });

export {
	FilePreviewView,
	ImagePreview
};
