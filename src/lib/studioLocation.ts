export type StudioMode = 'quiet' | 'play';
export type StudioPage = 'home' | 'work' | 'notes';

export const STUDIO_PAGE_LABELS: Record<StudioPage, string> = {
  home: '首页',
  work: '作品',
  notes: '手记',
};

export function readLegacyLink(hash = window.location.hash) {
  const [section, encodedId] = hash.slice(1).split('/');
  if (!encodedId) return;
  try {
    return { section, id: decodeURIComponent(encodedId) };
  } catch {
    return;
  }
}

export function normalizeStudioLocation() {
  const url = new URL(window.location.href);
  const view = url.searchParams.get('view');
  if (view !== null && view !== 'work' && view !== 'notes') {
    url.searchParams.delete('view');
    if (view === 'contact') url.hash = 'contact';
  } else if (readLegacyLink(url.hash)?.section === 'notes') {
    url.searchParams.set('view', 'notes');
  }
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
}

export function readStudioLocation() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const page: StudioPage = view === 'work' || view === 'notes' ? view : 'home';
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
