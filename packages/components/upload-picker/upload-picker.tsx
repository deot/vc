/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as uploadPickerProps, emits } from './upload-picker-props';
import { Upload } from '../upload/index';
import { SortList } from '../sort-list/index';
import { useUploadPicker } from './use-upload-picker';
import type { Slots } from './use-upload-picker';

export const UploadPicker = defineComponent({
	name: 'vc-upload-picker',
	props: uploadPickerProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useUploadPicker(props, context, { Upload, SortList });
	}
});
