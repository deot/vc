// 布局示例共用的菜单
export const menus = [
	{ value: 'overview', label: '概览', icon: 'grid' },
	{
		value: 'order',
		label: '订单',
		icon: 'list',
		children: [
			{ value: 'order-list', label: '全部订单' },
			{ value: 'order-export', label: '导出记录' },
			{
				value: 'service',
				label: '售后',
				children: [
					{ value: 'service-list', label: '售后单', badge: 8 },
					{ value: 'service-reason', label: '原因设置' }
				]
			}
		]
	},
	{
		value: 'goods',
		label: '商品',
		icon: 'cart',
		children: [
			{
				label: '商品管理',
				children: [
					{ value: 'goods-list', label: '商品列表' },
					{ value: 'goods-category', label: '商品分类' },
					{ value: 'goods-brand', label: '商品品牌' }
				]
			},
			{
				label: '库存管理',
				children: [
					{ value: 'stock-list', label: '库存列表' },
					{ value: 'stock-record', label: '变动记录' }
				]
			}
		]
	},
	{ value: 'message', label: '消息', icon: 'bell', badge: 12 },
	{
		value: 'data',
		label: '数据',
		icon: 'chart-line',
		children: [
			{ value: 'data-trade', label: '交易分析' },
			{ value: 'data-flow', label: '流量分析' }
		]
	}
];

// 选中项的完整路径，用于面包屑
export const getPath = (value, items = menus) => {
	for (const item of items) {
		if (item.value === value) return [item];
		const path = getPath(value, item.children || []);
		if (path.length) return [item, ...path];
	}
	return [];
};

// 面包屑只显示名称与图标
export const toCrumbs = path => path.map(({ label, icon }) => ({ label, icon }));
