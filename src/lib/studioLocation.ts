export type StudioMode = 'quiet' | 'play';
export type StudioPage = 'home' | 'work' | 'about' | 'contact';

export const STUDIO_PAGE_LABELS: Record<StudioPage, string> = {
  home: '首页',
  work: '作品',
  about: '理念',
  contact: '联系',
};

export function readStudioLocation() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const page: StudioPage = view === 'work' || view === 'about' || view === 'contact' ? view : 'home';
  const mode: StudioMode = params.get('mode') === 'minimal' ? 'quiet' : 'play';
  return { page, mode };
}

export function studioHref(page: StudioPage, mode: StudioMode, hash = '') {
  const url = new URL(window.location.href);
  if (page === 'home') url.searchParams.delete('view');
  else url.searchParams.set('view', page);
  if (mode === 'quiet') url.searchParams.set('mode', 'minimal');
  else url.searchParams.delete('mode');
  url.hash = hash;
  return url.pathname + url.search + url.hash;
}
