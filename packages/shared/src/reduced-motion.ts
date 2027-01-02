/**
 * 系统是否开启了"减少动态效果"：开启时不播放位移、平滑滚动等动画
 * @returns 是否开启；服务端、不支持 matchMedia 时为 false
 */
export const prefersReducedMotion = () => {
	return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
};
