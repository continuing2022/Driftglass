const artwork = import.meta.glob<string | undefined>(
  [
    '../assets/dailo/widget-medium.jpg',
    '../assets/dailo/today.jpg',
    '../assets/poster/terminal-cutout.webp',
    '../assets/resource/dailo-demo.mp4',
    '../assets/resource/dailo-poster.jpg',
    '../assets/resource/shiguang-demo.mp4',
    '../assets/resource/shiguang-poster.jpg',
  ],
  { eager: true, import: 'default', query: '?url' },
);

export const terminalCutout = artwork['../assets/poster/terminal-cutout.webp'];
export const todayPreviewUrl = artwork['../assets/dailo/today.jpg'];
export const widgetPreviewUrl = artwork['../assets/dailo/widget-medium.jpg'];
export const dailoDemoVideoUrl = artwork['../assets/resource/dailo-demo.mp4'];
export const dailoPosterUrl = artwork['../assets/resource/dailo-poster.jpg'];
export const shiguangDemoVideoUrl = artwork['../assets/resource/shiguang-demo.mp4'];
export const shiguangPosterUrl = artwork['../assets/resource/shiguang-poster.jpg'];
