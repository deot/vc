/** @jsxImportSource vue */

import { defineComponent, ref, computed, watch, nextTick } from 'vue';
import { props as pageProps } from './pagination-props';
import { Icon } from '../icon/index';
import { Select } from '../select/index';
import { InputNumber } from '../input/index';
import { useLocale } from '../locale';
import { defineEvents } from '../_internal/events';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	'update:current': [page: number];
	'change': [page: number];
	'page-size-change': [pageSize: number];
}

const emits = defineEvents<Events>({ 'update:current': null, 'change': null, 'page-size-change': null });

const COMPONENT_NAME = 'vc-pagination';

export const Pagination = defineComponent({
	name: COMPONENT_NAME,
	props: pageProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, { emit, slots, expose }) {
		const { t } = useLocale();
		const hackPage = ref<string | number>(props.current);
		const currentPage = ref();
		const currentPageSize = ref();

		const totalPage = computed(() => {
			const v = Math.ceil(props.count / currentPageSize.value);
			return (v === 0) ? 1 : v;
		});

		watch(
			() => props.current,
			(v) => {
				currentPage.value = v;
			},
			{ immediate: true }
		);

		watch(
			() => props.pageSize,
			(v) => {
				currentPageSize.value = v;
			},
			{ immediate: true }
		);

		watch(
			() => props.count,
			(v) => {
				const maxPage = Math.ceil(v / currentPageSize.value);
				if (maxPage < currentPage.value) {
					currentPage.value = (maxPage === 0 ? 1 : maxPage);
				}
			}
		);

		const resetPage = (page) => {
			if (currentPage.value != page) {
				currentPage.value = page;
				emit('update:current', page);
				emit('change', page);
			}
		};

		const previous = () => {
			const current = currentPage.value;
			if (current <= 1) {
				return false;
			}
			resetPage(current - 1);
		};

		const next = () => {
			const current = currentPage.value;
			if (current >= totalPage.value) {
				return false;
			}
			resetPage(current + 1);
		};

		const handleFastPre = () => {
			const page = currentPage.value - 5;
			if (page > 0) {
				resetPage(page);
			} else {
				resetPage(1);
			}
		};

		const handleFastNext = () => {
			const page = currentPage.value + 5;
			if (page > totalPage.value) {
				resetPage(totalPage.value);
			} else {
				resetPage(page);
			}
		};

		const resetPageSize = (pageSize: number) => {
			currentPageSize.value = pageSize;

			emit('page-size-change', pageSize);

			// 切换条数时，强制为第一页
			hackPage.value = totalPage.value < currentPage.value ? totalPage.value : currentPage.value;
			currentPage.value = 1;
		};

		const handleInput = (v: string | number) => {
			hackPage.value = +v > totalPage.value ? totalPage.value : v;
		};

		const handleEnter = () => {
			resetPage(Number(hackPage.value));
		};

		const root = ref<HTMLElement>();

		// 点击省略号后它可能被移除：焦点跟到当前页上。页码按 key 复用，点击的就是当前页，不需要处理
		const handleJump = async (change: () => void) => {
			change();
			if (!root.value?.contains(document.activeElement)) return;
			await nextTick();
			root.value?.querySelector<HTMLElement>('.vc-pagination__item.is-active')?.focus({ preventScroll: true });
		};

		expose({
			previous,
			next,
			resetPage
		});
		const renderPage = (page: number) => {
			const isActive = currentPage.value == page;
			return (
				<button
					key={page}
					type="button"
					class={[{ 'is-active': isActive }, 'vc-pagination__item']}
					title={`${page}`}
					aria-current={isActive ? 'page' : undefined}
					onClick={() => resetPage(page)}
				>
					<span>{page}</span>
				</button>
			);
		};

		const renderJump = (title: string, change: () => void) => (
			<button
				key={title}
				type="button"
				class="vc-pagination__item is-jump"
				title={title}
				aria-label={title}
				onClick={() => handleJump(change)}
			>
				...
			</button>
		);

		// 到头时用 aria-disabled：原生的 disabled 会让正在连续翻页的焦点丢失
		const renderStep = (icon: string, title: string, disabled: boolean, change: () => void) => (
			<button
				type="button"
				class={[{ 'is-disabled': disabled }, 'vc-pagination__item is-icon']}
				title={title}
				aria-label={title}
				aria-disabled={disabled || undefined}
				onClick={change}
			>
				<Icon type={icon} />
			</button>
		);

		// 首页、末页始终显示，中间为当前页前后各 2 页；与首尾只隔一页时直接显示该页，隔得更远时为省略号
		const renderPages = () => {
			const current = Number(currentPage.value);
			const total = totalPage.value;
			const start = Math.max(2, current - (current === 5 ? 3 : 2));
			const end = Math.min(total - 1, current + (total - current === 4 ? 3 : 2));
			const nodes = [renderPage(1)];
			current > 5 && nodes.push(renderJump(t('vc.Pagination.previousPages', { count: 5 }), handleFastPre));
			for (let page = start; page <= end; page++) {
				nodes.push(renderPage(page));
			}
			total - current >= 5 && nodes.push(renderJump(t('vc.Pagination.nextPages', { count: 5 }), handleFastNext));
			total > 1 && nodes.push(renderPage(total));
			return nodes;
		};

		return () => {
			return (
				<div ref={root} class="vc-pagination" role="navigation">
					{
						props.showCount && (
							<span class="vc-pagination__count">
								{
									slots.default
										? slots.default()
										: (
												<span>
													{t('vc.Pagination.total', { total: props.count })}
												</span>
											)
								}
							</span>
						)
					}
					{ renderStep('left', t('vc.Pagination.previousPage'), currentPage.value == 1, previous) }
					{ renderPages() }
					{ renderStep('right', t('vc.Pagination.nextPage'), currentPage.value == totalPage.value, next) }

					{
						(props.showSizer || props.showElevator) && (
							<div class="vc-pagination__size">
								{
									props.showSizer && (
										<div>
											<Select
												modelValue={currentPageSize.value}
												placement={props.placement}
												portal={props.portal}
												extra={t('vc.Pagination.pageSize', { size: currentPageSize.value })}
												class="vc-pagination__sizer"
												data={props.pageSizeOptions.map(i => ({
													value: i,
													label: t('vc.Pagination.pageSize', { size: `${i}` })
												}))}
												onChange={resetPageSize}
											/>
										</div>
									)
								}

								{
									props.showElevator && (
										<div class="vc-pagination__elevator">
											<span>{t('vc.Pagination.goto')}</span>
											<InputNumber
												modelValue={hackPage.value}
												step={0}
												min={1}
												max={totalPage.value}
												class="vc-pagination__input"
												spellcheck={false}
												autocomplete="off"
												onInput={handleInput}
												onEnter={handleEnter}
											/>
											<span>{t('vc.Pagination.page')}</span>
										</div>
									)
								}
							</div>
						)
					}
				</div>
			);
		};
	}
});
