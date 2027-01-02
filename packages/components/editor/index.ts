import { Editor as Editor$ } from './editor.tsx';
import { getMentions } from './mentions';
import { EditorView } from './editor-view.tsx';
import { quillProvider } from './provider/quill';
import '../select/style.scss';
import '../_internal/suggest/suggest.scss';
import './style.scss';

export const Editor = Object.assign(Editor$, { getMentions });

export type {
	EditorProvider,
	EditorProviderContext,
	EditorHandle,
	EditorRange,
	EditorNode,
	EditorLine,
	EditorBounds
} from './provider/types';

export {
	EditorView,
	quillProvider
};
