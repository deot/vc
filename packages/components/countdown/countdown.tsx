/** @jsxImportSource vue */

import { defineComponent, computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import type { SlotsType } from 'vue';
import { preZero } from '@deot/helper-utils';
import { debounce } from 'lodash-es';
import { props as countdownProps } from './countdown-props';
import { getTimestamp, formatter } from './utils';
import { Customer } from '../customer';
import { useLocale } from '../locale';
import { defineEvents } from '../_internal/events';

export type Slots = SlotsType<{
	default?: (e: Omit<CountdownChangeData, 'timestamp'> & { format: string; trim: boolean | string }) => any;
}>;

export interface CountdownChangeData {
	timestamp: number;
	day: string;
	hour: string;
	minute: string;
	second: string;
	millisecond: string;
}

interface Events {
	change: [data: CountdownChangeData];
	complete: [];
	error: [message: string];
}

const emits = defineEvents<Events>({ change: null, complete: null, error: null });

const COMPONENT_NAME = 'vc-countdown';

export const Countdown = defineComponent({
	name: COMPONENT_NAME,
	props: countdownProps,
	emits,
	slots: Object as Slots,
	setup(props, { emit, slots }) {
		const { t } = useLocale();
		const format = computed(() => props.format ?? t('vc.Countdown.format'));
		const day = ref('');
		const hour = ref('');
		const minute = ref('');
		const second = ref('');
		const millisecond = ref('');
		const isComplete = ref(false);

		const showResult = computed(() => {
			return !props.render && !slots.default;
		});
		// 周期
		const T = computed(() => {
			return props.t;
		});
		// 毫秒被除数
		const msDividend = computed(() => {
			if (props.t < 10) {
				return 1000;
			} else if (props.t < 100) {
				return 100;
			} else {
				return 10;
			}
		});
		// 偏移值
		const serverOffset = computed(() => {
			return props.serverTime
				? (getTimestamp(props.serverTime) - (new Date()).getTime())
				: 0;
		});
		// 目标时间
		const targetTimestamp = computed(() => {
			const timestamp = getTimestamp(props.targetTime);
			return props.targetTime && !timestamp ? 0 : timestamp;
		});
		// 无法解析时触发 error（不在 computed 里产生副作用）
		watch(
			() => props.targetTime,
			(v) => {
				v && !getTimestamp(v) && emit('error', '请设定时间以及格式');
			},
			{ immediate: true }
		);

		const result = computed(() => {
			if (!showResult.value) return;
			let v: string;

			v = formatter(format.value, [day.value, hour.value, minute.value, second.value, millisecond.value]);

			// 过滤00*
			if (props.trim) {
				const regex = new RegExp(
					`00(${formatter(format.value, Array.from({ length: 5 }, () => '|'))})?`,
					'g'
				);
				v = v.replace(regex, '');
			}

			return v;
		});

		const binds = computed(() => {
			if (showResult.value) return {};
			return {
				day: day.value,
				hour: hour.value,
				minute: minute.value,
				second: second.value,
				millisecond: millisecond.value,
				format: format.value,
				trim: props.trim,
			};
		});

		let timer: any;
		const run = () => {
			const currentTime = new Date((new Date()).getTime() + serverOffset.value).getTime();
			// 已过目标时间时剩余为 0，各字段不出现负数
			const timestamp = Math.max(targetTimestamp.value - currentTime, 0);

			const _second = 1000;
			const _minute = _second * 60;
			const _hour = _minute * 60;
			const _day = _hour * 24;

			day.value = preZero(Math.floor(timestamp / _day));
			hour.value = preZero(Math.floor((timestamp % _day) / _hour));
			minute.value = preZero(Math.floor((timestamp % _hour) / _minute));
			second.value = preZero(Math.floor((timestamp % _minute) / _second));
			millisecond.value = String(Math.floor(timestamp % 1000 / (1000 / msDividend.value))); // msDividend越小，取的毫秒级的位数应该越大

			if (timestamp <= 0) {
				stop();
				if (!isComplete.value) {
					isComplete.value = true;
					emit('change', {
						timestamp: 0,
						day: '00',
						hour: '00',
						minute: '00',
						second: '00',
						millisecond: '00',
					});
					emit('complete');
				}
			} else {
				emit('change', {
					timestamp,
					day: day.value,
					hour: hour.value,
					minute: minute.value,
					second: second.value,
					millisecond: millisecond.value,
				});
			}
		};

		const start = () => {
			if (targetTimestamp.value) {
				timer && clearInterval(timer);
				isComplete.value = false;
				run(); // 立即执行一次，界面马上展示当前数值
				timer = setInterval(run, T.value);
			}
		};

		const stop = () => {
			timer && clearInterval(timer);
		};

		const restart = debounce(() => {
			stop();
			start();
		}, 200, { leading: true });

		watch(() => props.targetTime, restart);
		watch(() => props.serverTime, restart);

		onMounted(start);
		onBeforeUnmount(stop);

		return () => {
			// 格式化结果本身就是 HTML
			return (
				<Customer
					wrap
					tag={props.tag}
					class="vc-countdown"
					render={slots.default || props.render || { type: 'html', value: result.value }}
					{...binds.value}
				/>
			);
		};
	}
});
