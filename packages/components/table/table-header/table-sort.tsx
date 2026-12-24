import { defineComponent, withModifiers } from 'vue';
import { Icon } from '../../icon';
import { defineEvents } from '../../vc/events';

interface Events {
	click: [order: string];
}

const emits = defineEvents<Events>({ click: null });

export const TableSort = defineComponent({
	name: 'vc-table-sort',
	props: {
		order: String
	},
	emits,
	setup(props, { emit }) {
		const handleClick = (v: string) => {
			emit('click', props.order !== v ? v : '');
		};

		return () => {
			return (
				<span class="vc-table-sort vc-drag-ignore">
					<span
						class={[
							{ 'is-ascending': props.order === 'ascending' },
							'vc-table-sort__icon vc-table-sort__icon--ascending'
						]}
						onClick={withModifiers(() => handleClick('ascending'), ['stop'])}
					>
						<Icon type="triangle-up" />
					</span>

					<span
						class={[
							{ 'is-descending': props.order === 'descending' },
							'vc-table-sort__icon vc-table-sort__icon--descending'
						]}
						onClick={withModifiers(() => handleClick('descending'), ['stop'])}
					>
						<Icon type="triangle-down" />
					</span>
				</span>
			);
		};
	},

});
