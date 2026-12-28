import type { Component } from 'vue';
import type { AuditComponentName } from './catalogue';
import ActionSheet from './modules/action-sheet.vue';
import Affix from './modules/affix.vue';
import Alert from './modules/alert.vue';
import Artboard from './modules/artboard.vue';
import AutoComplete from './modules/auto-complete.vue';
import BackTop from './modules/back-top.vue';
import Badge from './modules/badge.vue';
import Breadcrumb from './modules/breadcrumb.vue';
import Button from './modules/button.vue';
import Calendar from './modules/calendar.vue';
import Card from './modules/card.vue';
import Carousel from './modules/carousel.vue';
import Cascader from './modules/cascader.vue';
import Chart from './modules/chart.vue';
import Checkbox from './modules/checkbox.vue';
import Clipboard from './modules/clipboard.vue';
import Collapse from './modules/collapse.vue';
import ColorPicker from './modules/color-picker.vue';
import Countdown from './modules/countdown.vue';
import Counter from './modules/counter.vue';
import Customer from './modules/customer.vue';
import DatePicker from './modules/date-picker.vue';
import Debounce from './modules/debounce.vue';
import Defer from './modules/defer.vue';
import Descriptions from './modules/descriptions.vue';
import Divider from './modules/divider.vue';
import Drawer from './modules/drawer.vue';
import Dropdown from './modules/dropdown.vue';
import Editor from './modules/editor.vue';
import Expand from './modules/expand.vue';
import FilePreview from './modules/file-preview.vue';
import FloatButton from './modules/float-button.vue';
import Form from './modules/form.vue';
import Fragment from './modules/fragment.vue';
import Gesture from './modules/gesture.vue';
import Intersection from './modules/intersection.vue';
import Grid from './modules/grid.vue';
import Icon from './modules/icon.vue';
import Image from './modules/image.vue';
import ImageCrop from './modules/image-crop.vue';
import ImageProcessor from './modules/image-processor.vue';
import IndexBar from './modules/index-bar.vue';
import Input from './modules/input.vue';
import Layout from './modules/layout.vue';
import List from './modules/list.vue';
import Marquee from './modules/marquee.vue';
import Mention from './modules/mention.vue';
import Menu from './modules/menu.vue';
import Message from './modules/message.vue';
import Modal from './modules/modal.vue';
import NavBar from './modules/nav-bar.vue';
import Notice from './modules/notice.vue';
import Pagination from './modules/pagination.vue';
import Picker from './modules/picker.vue';
import Popconfirm from './modules/popconfirm.vue';
import Popover from './modules/popover.vue';
import Popup from './modules/popup.vue';
import Portal from './modules/portal.vue';
import Print from './modules/print.vue';
import Progress from './modules/progress.vue';
import Radio from './modules/radio.vue';
import Rate from './modules/rate.vue';
import RecycleList from './modules/recycle-list.vue';
import Resizer from './modules/resizer.vue';
import Result from './modules/result.vue';
import Scroller from './modules/scroller.vue';
import Select from './modules/select.vue';
import Skeleton from './modules/skeleton.vue';
import Slider from './modules/slider.vue';
import Snapshot from './modules/snapshot.vue';
import SortList from './modules/sort-list.vue';
import Spin from './modules/spin.vue';
import Splitter from './modules/splitter.vue';
import Steps from './modules/steps.vue';
import SwipeAction from './modules/swipe-action.vue';
import Switch from './modules/switch.vue';
import TabBar from './modules/tab-bar.vue';
import Table from './modules/table.vue';
import Tabs from './modules/tabs.vue';
import Tag from './modules/tag.vue';
import Text from './modules/text.vue';
import Textarea from './modules/textarea.vue';
import Theme from './modules/theme.vue';
import Timeline from './modules/timeline.vue';
import TimePicker from './modules/time-picker.vue';
import Toast from './modules/toast.vue';
import Tour from './modules/tour.vue';
import Transition from './modules/transition.vue';
import Tree from './modules/tree.vue';
import Upload from './modules/upload.vue';
import UploadPicker from './modules/upload-picker.vue';
import VirtualKeyboard from './modules/virtual-keyboard.vue';
import Watermark from './modules/watermark.vue';

export const MODULES = {
	ActionSheet,
	Affix,
	Alert,
	Artboard,
	AutoComplete,
	BackTop,
	Badge,
	Breadcrumb,
	Button,
	Calendar,
	Card,
	Carousel,
	Cascader,
	Chart,
	Checkbox,
	Clipboard,
	Collapse,
	ColorPicker,
	Countdown,
	Counter,
	Customer,
	DatePicker,
	Debounce,
	Defer,
	Descriptions,
	Divider,
	Drawer,
	Dropdown,
	Editor,
	Expand,
	FilePreview,
	FloatButton,
	Form,
	Fragment,
	Gesture,
	Intersection,
	Grid,
	Icon,
	Image,
	ImageCrop,
	ImageProcessor,
	IndexBar,
	Input,
	Layout,
	List,
	Marquee,
	Mention,
	Menu,
	Message,
	Modal,
	NavBar,
	Notice,
	Pagination,
	Picker,
	Popconfirm,
	Popover,
	Popup,
	Portal,
	Print,
	Progress,
	Radio,
	Rate,
	RecycleList,
	Resizer,
	Result,
	Scroller,
	Select,
	Skeleton,
	Slider,
	Snapshot,
	SortList,
	Spin,
	Splitter,
	Steps,
	SwipeAction,
	Switch,
	TabBar,
	Table,
	Tabs,
	Tag,
	Text,
	Textarea,
	Theme,
	Timeline,
	TimePicker,
	Toast,
	Tour,
	Transition,
	Tree,
	Upload,
	UploadPicker,
	VirtualKeyboard,
	Watermark
} as Record<AuditComponentName, Component>;
