const artwork = import.meta.glob<string | undefined>(
  ['../assets/dailo/widget-medium.jpg', '../assets/dailo/today.jpg', '../assets/poster/terminal-cutout.png'],
  { eager: true, import: 'default', query: '?url' },
);

export const terminalCutout = artwork['../assets/poster/terminal-cutout.png'];
export const todayPreviewUrl = artwork['../assets/dailo/today.jpg'];
export const widgetPreviewUrl = artwork['../assets/dailo/widget-medium.jpg'];
