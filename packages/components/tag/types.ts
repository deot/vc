// 单个颜色由它派生背景与文字；数组为 [背景, 文字, 图标?]
export type TagColorValue = string | string[];

// 或 { 名称: 颜色 }，名称由 options 匹配
export type TagColor = TagColorValue | Record<string, TagColorValue>;

// { 名称: 值[] }，或由值得到名称
export type TagOptions = Record<string, any[]> | ((value: any) => string | null | undefined);
