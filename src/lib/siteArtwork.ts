const artwork = import.meta.glob<string | undefined>(
  [
    '../assets/poster/terminal-cutout.webp',
    '../assets/resource/dailo-demo.mp4',
    '../assets/resource/shiguang-demo.mp4',
    '../assets/resource/shiguang-poster.jpg',
  ],
  { eager: true, import: 'default', query: '?url' },
);

export const terminalCutout = artwork['../assets/poster/terminal-cutout.webp'];
export const dailoDemoVideoUrl = artwork['../assets/resource/dailo-demo.mp4'];
export const shiguangDemoVideoUrl = artwork['../assets/resource/shiguang-demo.mp4'];
export const shiguangPosterUrl = artwork['../assets/resource/shiguang-poster.jpg'];
