import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, BookOpen, Maximize2, Minus, Play, Plus, RotateCw, Sparkles } from 'lucide-react';
import type { WebCraftProject } from '../types/space';

const LOAD_TIMEOUT = 10_000;
const MESSAGE_PREFIX = 'continuing:preview:';

export function StageLoading({ label }: { label: string }) {
  return (
    <div className="craft-preview-skeleton" role="status">
      <span>{label}</span>
      <div aria-hidden="true"><i /><i /><i /></div>
    </div>
  );
}

function serverDisallowsEmbedding(response: Response) {
  const origin = new URL(response.url).origin;
  const parent = window.location.origin;
  const policies = response.headers.get('Content-Security-Policy') ?? '';
  const ancestors = policies.split(',').flatMap((policy) => {
    const directive = policy.split(';').map((item) => item.trim()).find((item) => /^frame-ancestors(\s|$)/i.test(item));
    return directive ? [directive.split(/\s+/).slice(1)] : [];
  });

  if (ancestors.length) {
    return ancestors.some((sources) => {
      // The browser evaluates the full CSP grammar. Only report definite denials here.
      if (!sources.every((source) => ["'none'", "'self'", '*'].includes(source) || /^https?:\/\/[^\s/*]+\/?$/i.test(source))) return false;
      return !sources.some((source) => source === '*' ||
        (source === "'self'" ? parent === origin : source.replace(/\/$/, '') === parent));
    });
  }

  const frameOptions = response.headers.get('X-Frame-Options')?.split(',').map((value) => value.trim().toUpperCase());
  return frameOptions?.includes('DENY') || (frameOptions?.includes('SAMEORIGIN') && parent !== origin);
}

function WebProjectCover({ project }: { project: WebCraftProject }) {
  if (project.coverImage) {
    return <img className="web-stage-cover-image" src={project.coverImage.src} alt={project.coverImage.alt} loading="lazy" />;
  }

  if (project.id === 'foliora') {
    return (
      <div className="web-cover web-cover-foliora" aria-hidden="true">
        <aside className="web-cover-sidebar">
          <strong><Sparkles size={19} /> Foliora</strong>
          <span className="web-cover-new"><Plus size={13} /> 新建对话</span>
          <small>最近对话</small>
          <span>团队协作约定</span>
          <span>发布流程与检查清单</span>
          <span className="web-cover-library"><BookOpen size={13} /> 个人知识库</span>
        </aside>
        <div className="web-cover-workspace">
          <span className="web-cover-model">Foliora <small>知识库问答</small></span>
          <div className="web-cover-conversation">
            <span className="web-cover-query">团队代码评审有哪些约定？</span>
            <div className="web-cover-answer">
              <span><Sparkles size={15} /> <strong>Foliora</strong></span>
              <p>提交 PR 时先说明改动动机、影响范围和验证结果。涉及公共接口时，附上兼容方案。</p>
              <small><BookOpen size={13} /> 团队协作手册.md</small>
            </div>
          </div>
          <span className="web-cover-input">问问 Foliora <ArrowUp size={18} /></span>
        </div>
      </div>
    );
  }

  if (project.id === 'feishu-blocks') {
    return (
      <div className="web-cover web-cover-editor" aria-hidden="true">
        <aside className="web-cover-sidebar">
          <strong><BookOpen size={17} /> 工作笔记</strong>
          <span className="web-cover-new">项目交付清单</span>
          <span>架构讨论</span>
          <span>阶段回顾</span>
        </aside>
        <div className="web-cover-document">
          <small>工作笔记 / 项目交付清单</small>
          <strong>项目交付清单</strong>
          <p>在同一篇 Markdown 里整理设计变更、验证记录和后续事项。</p>
          <span className="web-cover-inline-block"><Plus size={16} /> 插入 Markdown 块</span>
          <div className="web-cover-blocks"><span>H₂　标题</span><span>☑　待办</span><span>❝　引用</span></div>
        </div>
      </div>
    );
  }

  return (
    <div className="web-cover web-cover-skills" aria-hidden="true">
      <div className="web-cover-report">
        <small>TEST IMPACT ANALYSIS</small>
        <strong>从代码改动到回归用例</strong>
        <div className="web-cover-report-steps">
          <span><b>输入</b> 作品筛选规则变更</span>
          <span><b>分析</b> 项目锚点与空分类</span>
          <span><b>产物</b> 可执行的回归用例</span>
        </div>
      </div>
    </div>
  );
}

export function WebProjectStage({ project, expanded = false, onExperience, onExpand, onOpenLocal }: {
  project: WebCraftProject;
  expanded?: boolean;
  onExperience: () => void;
  onExpand?: () => void;
  onOpenLocal?: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const gateRef = useRef<HTMLButtonElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const fallbackRef = useRef<HTMLAnchorElement>(null);
  const focusAfterTransition = useRef<'gate' | 'fallback'>(undefined);
  const unbindFrameKey = useRef<() => void>(undefined);
  const { iframeUrl, requireReadyMessage } = project;
  const targetOrigin = iframeUrl && new URL(iframeUrl).origin;
  const [near, setNear] = useState(expanded);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [interacting, setInteracting] = useState(false);
  const active = Boolean(iframeUrl && status === 'ready' && interacting);

  useLayoutEffect(() => {
    const nextFocus = focusAfterTransition.current;
    focusAfterTransition.current = undefined;
    if (nextFocus === 'gate') {
      gateRef.current?.focus({ preventScroll: true });
      return;
    }
    if (nextFocus === 'fallback') {
      fallbackRef.current?.focus({ preventScroll: true });
      return;
    }
    const focused = document.activeElement;
    if (focused !== document.body && !stageRef.current?.contains(focused)) return;
    if (active) exitRef.current?.focus({ preventScroll: true });
    if (status === 'failed' && interacting) fallbackRef.current?.focus({ preventScroll: true });
  }, [active, interacting, status]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !iframeUrl || near) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setNear(true);
    }, { rootMargin: '360px 0px' });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [near, iframeUrl]);

  useEffect(() => {
    if (!near || !iframeUrl) return;
    const controller = new AbortController();
    // A site can expose its frame headers to the gallery through CORS.
    // An opaque result is inconclusive, so leave that case to navigation/the readiness handshake.
    void fetch(iframeUrl, { method: 'HEAD', signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted && serverDisallowsEmbedding(response)) setStatus('failed');
      })
      .catch(() => {});
    return () => {
      controller.abort();
      unbindFrameKey.current?.();
    };
  }, [near, iframeUrl, attempt]);

  useEffect(() => {
    if (!near || !iframeUrl || status !== 'loading') return;
    const timeout = window.setTimeout(() => setStatus('failed'), LOAD_TIMEOUT);
    return () => window.clearTimeout(timeout);
  }, [status, near, iframeUrl, attempt]);

  const exit = useCallback(() => {
    focusAfterTransition.current = 'gate';
    setInteracting(false);
  }, []);

  const handleEscape = useCallback((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !active) return;
    const modal = document.querySelector('dialog:modal');
    if (modal && !modal.contains(stageRef.current)) return;
    event.preventDefault();
    event.stopPropagation();
    exit();
  }, [active, exit]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !active) return;
    window.addEventListener('keydown', handleEscape, true);
    try {
      const child = frame.contentDocument;
      child?.addEventListener('keydown', handleEscape, true);
      unbindFrameKey.current = () => child?.removeEventListener('keydown', handleEscape, true);
    } catch {
      // Cross-origin frames can forward Escape using the message bridge below.
    }
    return () => {
      window.removeEventListener('keydown', handleEscape, true);
      unbindFrameKey.current?.();
      unbindFrameKey.current = undefined;
    };
  }, [active, handleEscape, attempt]);

  useEffect(() => {
    if (!near || !targetOrigin) return;
    function onMessage(event: MessageEvent) {
      if (event.source !== frameRef.current?.contentWindow || event.origin !== targetOrigin) return;
      if (event.data === `${MESSAGE_PREFIX}ready`) {
        setStatus((current) => current === 'loading' ? 'ready' : current);
      } else if (event.data === `${MESSAGE_PREFIX}escape` && active) {
        exit();
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [near, targetOrigin, active, exit]);

  function reload() {
    setNear(true);
    setInteracting(false);
    setStatus('loading');
    setAttempt((value) => value + 1);
  }

  function handleFrameLoad() {
    const child = frameRef.current?.contentDocument;
    if (targetOrigin === window.location.origin && !child) {
      setStatus('failed');
      return;
    }
    if (active) {
      unbindFrameKey.current?.();
      child?.addEventListener('keydown', handleEscape, true);
      unbindFrameKey.current = () => child?.removeEventListener('keydown', handleEscape, true);
    }
    if (requireReadyMessage && targetOrigin) {
      frameRef.current?.contentWindow?.postMessage(`${MESSAGE_PREFIX}ping`, targetOrigin);
    } else {
      setStatus((current) => current === 'loading' ? 'ready' : current);
    }
  }

  return (
    <div className="web-stage" ref={stageRef} data-expanded={expanded || undefined}>
      <div className="web-stage-chrome">
        <span className="web-stage-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="web-stage-address" title={iframeUrl}>{iframeUrl ?? `${project.title} · 站内预览`}</span>
        <div className="web-stage-tools">
          {active && <button ref={exitRef} className="web-stage-exit" type="button" onClick={exit}><Minus size={14} /> 退出交互</button>}
          <button type="button" aria-label="重新加载" title="重新加载" disabled={!iframeUrl} onClick={reload}><RotateCw size={16} /></button>
          {onExpand && (
            <button type="button" aria-haspopup="dialog" aria-label="全屏体验" title="全屏体验" onClick={() => {
              setInteracting(false);
              onExpand();
            }}><Maximize2 size={16} /></button>
          )}
          {iframeUrl && (
            <a href={iframeUrl} target="_blank" rel="noreferrer" aria-label="新窗口打开" title="新窗口打开"><ArrowUpRight size={18} /></a>
          )}
        </div>
      </div>
      <div className="web-stage-viewport" data-active={active || undefined} aria-busy={near && Boolean(iframeUrl) && status === 'loading'}>
        {(!iframeUrl || !near || status !== 'ready') && (
          <div className="web-stage-cover"><WebProjectCover project={project} /></div>
        )}
        {near && iframeUrl && status !== 'failed' && (
          <iframe
            key={attempt}
            ref={frameRef}
            src={iframeUrl}
            title={`${project.title} 在线体验`}
            tabIndex={active ? 0 : -1}
            allow="fullscreen"
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
            onLoad={handleFrameLoad}
            onError={() => setStatus('failed')}
            data-ready={status === 'ready' || undefined}
          />
        )}
        {!active && (
          <div className="web-stage-gate">
            {near && iframeUrl && status === 'loading' ? <StageLoading label="正在加载在线体验…" /> : null}
            {iframeUrl && status === 'failed' ? (
              <div className="web-stage-unavailable">
                <span role="status">在线预览暂不可用</span>
                <a ref={fallbackRef} className="web-stage-play" href={iframeUrl} target="_blank" rel="noreferrer">新窗口打开体验 <ArrowUpRight size={17} /></a>
              </div>
            ) : null}
            {(!iframeUrl || status === 'ready' || !near) && (
              <button ref={gateRef} type="button" className="web-stage-play" aria-haspopup={iframeUrl ? undefined : 'dialog'} onClick={() => {
                if (!iframeUrl) onExperience();
                else {
                  setNear(true);
                  setInteracting(true);
                }
              }}><Play size={17} aria-hidden="true" /> {iframeUrl ? '点击直接体验' : '打开站内演示'}</button>
            )}
          </div>
        )}
      </div>
      {iframeUrl && (
        <div className="web-stage-help">
          <span>{active ? '完成后可退出交互' : '点击体验后可在窗口内操作'}</span>
          <div>
            {status === 'ready' && <button type="button" onClick={() => {
              focusAfterTransition.current = 'fallback';
              setInteracting(false);
              setStatus('failed');
            }}>无法显示？</button>}
            {onOpenLocal && <button type="button" onClick={onOpenLocal}>打开站内演示</button>}
          </div>
        </div>
      )}
    </div>
  );
}
