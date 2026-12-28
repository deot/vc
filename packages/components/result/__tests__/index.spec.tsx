// @vitest-environment jsdom

import { Icon, MResult, Result, Table, VcInstance, enUS, zhCN } from '@deot/vc';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';

const getIcon = (wrapper: any) => wrapper.findComponent(Icon).props('type');

describe('index.ts', () => {
	afterEach(() => {
		VcInstance.configure({ locale: zhCN, renderEmpty: void 0 });
	});

	it('basic', () => {
		expect(typeof Result).toBe('object');
		expect(typeof MResult).toBe('object');
	});

	it('默认值：info、medium、上下布局，没有标题与其它区域', () => {
		const wrapper = mount(() => (<Result />));
		const root = wrapper.find('.vc-result');

		expect(root.classes()).toEqual(['vc-result', 'is-info', 'is-medium', 'is-vertical']);
		expect(getIcon(wrapper)).toBe('info-mark');
		expect(root.find('.vc-result__body').element.children).toHaveLength(0);
	});

	it.each([
		['info', 'info-mark', 'info', ''],
		['success', 'check', 'success', ''],
		['warning', 'exclamation-mark', 'warning', ''],
		['error', 'close', 'error', ''],
		['empty', 'inbox', 'empty', '暂无数据'],
		['403', 'lock', 'warning', '暂无访问权限'],
		['404', 'file-search', 'info', '页面不存在'],
		['500', 'server', 'error', '服务异常，请稍后重试']
	])('type: %s', (type, icon, status, title) => {
		const wrapper = mount(() => (<Result type={type} />));

		expect(getIcon(wrapper)).toBe(icon);
		expect(wrapper.find('.vc-result').classes()).toContain(`is-${status}`);
		expect(wrapper.text()).toBe(title);
	});

	it('type: 数字与字符串等价，未内置的值按 error 显示且没有默认标题', () => {
		const wrapper = mount(() => (<Result type={404} />));
		expect(getIcon(wrapper)).toBe('file-search');
		expect(wrapper.text()).toBe('页面不存在');

		const unknown = mount(() => (<Result type={502} />));
		expect(getIcon(unknown)).toBe('close');
		expect(unknown.find('.vc-result').classes()).toContain('is-error');
		expect(unknown.text()).toBe('');
	});

	it('title: 优先于默认标题，空字符串不显示，数字 0 有效', () => {
		expect(mount(() => (<Result type="404" title="找不到内容" />)).text()).toBe('找不到内容');
		expect(mount(() => (<Result type="404" title="" />)).find('.vc-result__title').exists()).toBe(false);
		expect(mount(() => (<Result title={0} />)).find('.vc-result__title').text()).toBe('0');
	});

	it('默认标题跟随语言切换', async () => {
		const wrapper = mount(() => (<Result type="404" />));
		VcInstance.configure({ locale: enUS });
		await nextTick();
		expect(wrapper.text()).toBe('Page not found');
	});

	it('title / description: 字符串按文本渲染，{ type: \'html\' } 渲染为 HTML', () => {
		const wrapper = mount(() => (
			<Result title="<b>文本</b>" description={{ type: 'html', value: '<b class="html">内容</b>' }} />
		));

		expect(wrapper.find('.vc-result__title').text()).toBe('<b>文本</b>');
		expect(wrapper.find('.vc-result__desc .html').text()).toBe('内容');
	});

	it('icon: 字符串替换图标、颜色仍随 type，true 与空字符串按 type，false 不显示', () => {
		const wrapper = mount(() => (<Result type="success" icon="gift" />));
		expect(getIcon(wrapper)).toBe('gift');
		expect(wrapper.find('.vc-result').classes()).toContain('is-success');

		expect(getIcon(mount(() => (<Result type="success" icon />)))).toBe('check');
		expect(getIcon(mount(() => (<Result type="success" icon="" />)))).toBe('check');
		expect(mount(() => (<Result icon={false} />)).find('.vc-result__icon').exists()).toBe(false);
	});

	it('slots: 优先于属性，icon 插槽不带圆底，内容在按钮区之前', () => {
		const wrapper = mount(() => (
			<Result title="属性标题" description="属性说明" icon={false}>
				{{
					icon: () => (<i class="media" />),
					title: () => '插槽标题',
					description: () => '插槽说明',
					default: () => '内容',
					footer: () => (<button>按钮</button>)
				}}
			</Result>
		));

		expect(wrapper.find('.vc-result__media .media').exists()).toBe(true);
		expect(wrapper.find('.vc-result__icon').exists()).toBe(false);
		expect([...wrapper.find('.vc-result__body').element.children].map(i => [i.className, i.textContent])).toEqual([
			['vc-result__title', '插槽标题'],
			['vc-result__desc', '插槽说明'],
			['vc-result__content', '内容'],
			['vc-result__footer', '按钮']
		]);
	});

	it('size / vertical', () => {
		const wrapper = mount(() => (<Result size="large" vertical={false} />));
		expect(wrapper.find('.vc-result').classes()).toEqual(['vc-result', 'is-info', 'is-large', 'is-horizontal']);
	});

	it('更新 type 后图标、颜色与标题一起变化', async () => {
		const wrapper = mount(Result, { props: { type: 'empty' } });
		await wrapper.setProps({ type: 500 });

		expect(getIcon(wrapper)).toBe('server');
		expect(wrapper.classes()).toContain('is-error');
		expect(wrapper.text()).toBe('服务异常，请稍后重试');
	});

	it('MResult: 根节点另有标记类，其余相同', () => {
		const wrapper = mount(() => (<MResult type="403" vertical={false} />));
		expect(wrapper.find('.vc-result').classes()).toEqual(['vc-result', 'vcm-result', 'is-warning', 'is-medium', 'is-horizontal']);
		expect(wrapper.text()).toBe('暂无访问权限');
	});

	it('在全局 renderEmpty 中返回', async () => {
		VcInstance.configure({ renderEmpty: () => (<Result type="empty" size="small" />) });
		const wrapper = mount(() => (<Table data={[]} />));
		await nextTick();
		expect(wrapper.find('.vc-table .vc-result').classes()).toContain('is-empty');
	});
});
