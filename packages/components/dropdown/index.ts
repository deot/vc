import { Dropdown as Dropdown$ } from './dropdown.tsx';
import { DropdownMenu } from './dropdown-menu.tsx';
import { DropdownItem } from './dropdown-item.tsx';
import { open } from './dropdown-context.tsx';
import './style.scss';

export type * from './types';
export const Dropdown = Object.assign(Dropdown$, { open });

export {
	DropdownMenu,
	DropdownItem
};
