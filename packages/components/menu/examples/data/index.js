export const createData = () => [
	{ value: 'overview', label: '概览', icon: 'grid', to: '/overview' },
	{
		value: 'order',
		label: '订单',
		icon: 'list',
		children: [
			{ value: 'order-list', label: '全部订单', to: '/order/list' },
			{ value: 'order-export', label: '导出记录', to: '/order/export' },
			{
				value: 'service',
				label: '售后',
				children: [
					{ value: 'service-list', label: '售后单', badge: 8, to: '/service/list' },
					{ value: 'service-reason', label: '原因设置', to: '/service/reason' }
				]
			}
		]
	},
	{
		value: 'goods',
		label: '商品',
		icon: 'cart',
		children: [
			{ value: 'goods-list', label: '商品列表', to: '/goods/list' },
			{ value: 'goods-category', label: '商品分类', to: '/goods/category' },
			{ value: 'goods-stock', label: '库存管理（名称较长时省略）', to: '/goods/stock' }
		]
	},
	{ value: 'message', label: '消息', icon: 'bell', badge: 12, to: '/message' },
	{
		value: 'data',
		label: '数据',
		icon: 'chart-line',
		to: '/data',
		children: [
			{ value: 'data-trade', label: '交易分析', to: '/data/trade' },
			{ value: 'data-flow', label: '流量分析', to: '/data/flow' }
		]
	},
	{ value: 'docs', label: '帮助文档', icon: 'info', divider: true, href: 'https://example.com', attrs: { target: '_blank' } },
	{ value: 'setting', label: '设置', icon: 'setting', disabled: true, to: '/setting' }
];

export const createGroups = () => [
	{
		label: '经营',
		children: [
			{ value: 'trade', label: '交易', icon: 'cart' },
			{ value: 'cash', label: '资金', icon: 'wallet' }
		]
	},
	{
		label: '管理',
		children: [
			{ value: 'staff', label: '员工', icon: 'user' },
			{ value: 'place', label: '门店', icon: 'location' }
		]
	}
];
