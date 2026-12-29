import type { App, ComponentInternalInstance } from 'vue';
import type { Language } from '@deot/vc-locale';
import { zhCN } from '@deot/vc-locale';
import { VARIABLES } from '../theme/constant';
import type { CustomerData, CustomerRender, RenderEmpty } from '../customer/types';
import type { DescriptionsOptions } from '../descriptions/types';
import type { FilePreviewOptions } from '../file-preview/types';
import type { ImageFormatter } from '../image/image-props';
import type { SnapshotDownload } from '../snapshot/snapshot-props';
import type { SnapshotProvider } from '../snapshot/provider/types';
import type { ChartProvider } from '../chart/provider/types';
import type { EditorProvider } from '../editor/provider/types';
import type { TourConfig } from '../tour/types';
import type { UploadCallback, UploadEnhancer } from '../upload/types';
import type { PickerEnhancer } from '../upload-picker/types';
import type { SearchMatch, SearchMode } from '../select/utils';
import type { DatePickerShortcuts } from '../date-picker/types';
import type { TableColumnTypeOptions } from '../table/types';
import type { TagColorValue } from '../tag/types';

const nil = void 0;

export type Options = Partial<{
	[key: string]: any;
	locale: Language;
	// 写入 HTML 前的清洗：库内所有按 HTML 渲染的内容都会经过；instance.parent 是使用它的组件
	sanitize: (data: { value: string; instance: ComponentInternalInstance }) => string;
	// 以下三项由多个组件共用，移动端读同一份
	// 搜索关键词的分隔符 { and, or }：Select、TreeSelect、Cascader、AutoComplete 未传 searchMatch 时使用
	searchMatch: SearchMatch;
	// searchable 为 true 时搜索框的位置：Select、TreeSelect、Cascader 桌面端使用，仍缺省为 'inline'
	searchMode: SearchMode;
	// 空状态的内容：Select、TreeSelect、Cascader、Tree、Table 没有 empty 插槽与 emptyText 时使用；返回 undefined 时为内置文案
	renderEmpty: RenderEmpty;
	Theme: {
		variables: Record<string, string>;
	};
	MListItem: {
		to: (data: { value: any; instance: ComponentInternalInstance }) => any;
	};
	// 没有监听 back 时调用；返回值不为 undefined 时视为已接管，否则回到上一页（history.back）
	MNavBar: {
		back: (data: { instance: ComponentInternalInstance }) => any;
	};
	// 返回值不为 undefined 时视为已接管跳转；instance 是被点击的 MTabBarItem
	MTabBar: {
		to: (data: { value: any; instance: ComponentInternalInstance }) => any;
	};
	// Menu 与 MMenu 共用：item 是传入的选项，instance 是所在的 Menu；返回值不为 undefined 时视为已接管跳转
	Menu: {
		to: (data: { value: any; item: any; instance: ComponentInternalInstance; mobile: boolean }) => any;
	};
	// item 是传入的选项，instance 是所在的 Breadcrumb；返回值不为 undefined 时视为已接管跳转
	Breadcrumb: {
		to: (data: { value: any; item: any; instance: ComponentInternalInstance }) => any;
	};
	Image: {
		formatter?: ImageFormatter;
	};
	// 每周第一天，1 至 7 表示周一至周日；组件未传 firstDayOfWeek 时使用，仍缺省为 7
	Calendar: {
		firstDayOfWeek?: number;
	};
	// 组件未传对应的 prop 时使用；shortcuts 为数组时所有 type 共用，为函数时按 { type, instance } 返回
	DatePicker: {
		firstDayOfWeek?: number;
		shortcuts?: DatePickerShortcuts;
	};
	// 单个组件的搜索配置，优先于上面共用的 searchMatch、searchMode；移动端（MSelect 等）读同名键
	Select: { searchMatch?: SearchMatch; searchMode?: SearchMode };
	TreeSelect: { searchMatch?: SearchMatch; searchMode?: SearchMode };
	Cascader: { searchMatch?: SearchMatch; searchMode?: SearchMode };
	AutoComplete: { searchMatch?: SearchMatch };
	FilePreview: FilePreviewOptions;
	Descriptions: DescriptionsOptions;
	Tour: TourConfig;
	Portal: {
		[key: string]: any;
		// 弹层挂载成独立应用时调用，用来注册全局插件
		install?: (app: App) => any;
	};
	// RecycleList 与 MRecycleList 共用：渲染函数的第一个参数带 mobile（MRecycleList 为 true），renderRefresh 为 { status, type, mobile }
	// animated：组件未传时使用，仍缺省为 false；内部用到它的组件（Table、Select 等）不受影响
	RecycleList: Partial<Record<
		'renderRefresh' | 'renderPlaceholder' | 'renderLoading' | 'renderComplete' | 'renderEmpty' | 'renderError',
		CustomerRender
	>> & { animated?: boolean };
	// 行与列的过渡，组件未传 animated 时使用，仍缺省为 false；移动端读同名键，TreeSelect 随 Tree
	Table: { animated?: boolean };
	Tree: { animated?: boolean };
	TableColumn: {
		line?: number;
		headerLine?: number;
		// 应用自己的列类型 { 类型名: 列的缺省配置 }，Table 与 MTable 共用；不能覆盖内置类型
		types?: Record<string, TableColumnTypeOptions>;
	};
	// 应用自己的颜色名称，Tag 与 MTag 共用；与预设同名时覆盖预设
	// up、down、flat 为 trend 的颜色，缺省为 success、error、default（绿涨红跌）
	Tag: {
		colors?: Record<string, TagColorValue>;
	};
	// 组件未传 provider 时使用，仍缺省为内置的 echartsProvider
	Chart: {
		provider?: ChartProvider;
	};
	Snapshot: {
		// 组件未传 provider 时使用，仍缺省为内置的 snapdomProvider
		provider?: SnapshotProvider;
		options?: Record<string, any>;
		download?: SnapshotDownload;
	};
	Upload: Partial<Pick<UploadCallback, 'onRequest' | 'onResponse' | 'onMessage'>> & {
		name?: string;
		enhancer?: UploadEnhancer;
	};
	UploadPicker: {
		enhancer?: PickerEnhancer;
	};
	Editor: {
		// 组件未传 provider 时使用，仍缺省为内置的 quillProvider
		provider?: EditorProvider;
		options?: Record<string, any>;
		enhancer?: PickerEnhancer;
	};
	Customer: {
		// 渲染前转换 { type, value } 的内容，用于扩展自定义类型；字符串不经过它
		formatter?: (data: CustomerData & { instance: ComponentInternalInstance }) => any;
	};
}>;

export type ResolvedOptions = Options & {
	locale: Language;
};

/**
 * 组件的配置项
 */
export const defaults: ResolvedOptions = {
	locale: zhCN,
	sanitize: nil,
	searchMatch: nil,
	searchMode: nil,
	renderEmpty: nil,
	AutoComplete: {
		searchMatch: nil
	},
	Calendar: {
		firstDayOfWeek: nil
	},
	Cascader: {
		searchMatch: nil,
		searchMode: nil
	},
	Customer: {
		formatter: nil
	},
	DatePicker: {
		firstDayOfWeek: nil,
		shortcuts: nil
	},
	Descriptions: {
		renderValue: nil
	},
	Editor: {
		provider: nil,
		options: nil,
		enhancer: nil
	},
	Portal: {
		install: nil
	},
	Select: {
		searchMatch: nil,
		searchMode: nil
	},
	RecycleList: {
		renderRefresh: nil,
		renderPlaceholder: nil,
		renderLoading: nil,
		renderComplete: nil,
		renderEmpty: nil,
		renderError: nil,
		animated: nil
	},
	Chart: {
		provider: nil
	},
	Snapshot: {
		provider: nil,
		options: nil,
		download: nil
	},
	Table: {
		animated: nil
	},
	TableColumn: {
		line: nil,
		headerLine: nil,
		types: nil
	},
	Tag: {
		colors: nil
	},
	Theme: {
		variables: VARIABLES
	},
	Tree: {
		animated: nil
	},
	TreeSelect: {
		searchMatch: nil,
		searchMode: nil
	},
	Upload: {
		onRequest: nil,
		onResponse: nil,
		onMessage: nil
	},
	UploadPicker: {
		enhancer: nil
	},
	Image: {
		formatter: nil
	},
	FilePreview: {
		getFileType: nil,
		getFileName: nil,
		enhancer: nil,
		renderSlide: nil,
		imageOptions: {
			fit: 'max-edge',
			max: 10,
			min: 1
		}
	},
	Tour: {
		cache: true,
		cacheTypes: ['finish', 'skip'],
		getCache: nil,
		setCache: nil,
		onOpen: nil
	},
};
