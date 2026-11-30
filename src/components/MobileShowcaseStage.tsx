import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BatteryFull, CalendarDays, Camera, House, Play, Signal, Sparkles } from 'lucide-react';
import foodNotePhoto from '../assets/resource/foodnote-sample.jpg';
import type { CraftScreenshot, MobileCraftProject } from '../types/space';

type FoodNoteMock = Extract<CraftScreenshot, { mock: string }>['mock'];

const meals = [
  { name: '早餐', time: '08:30', icon: '🍳' },
  { name: '午餐', time: '12:20', icon: '🍱' },
  { name: '晚餐', time: '19:10', icon: '🍜' },
  { name: '夜宵', time: '补记', icon: '🍪' },
];

function FoodNoteMockScreen({ screen }: { screen: FoodNoteMock }) {
  return (
    <div className="food-screen">
      <div className="food-screen-status"><span>9:41</span><span><Signal /><BatteryFull /></span></div>
      <div className="food-screen-main">
        <header><span>食光日记</span><Sparkles /></header>
        {screen === 'journal' && (
          <>
            <small>11 月 27 日 · 星期五</small>
            <strong>今天吃了什么</strong>
            <div className="food-screen-meals">
              {meals.map(({ name, time, icon }) => (
                <div key={name}><span>{icon}</span><b>{name}</b><small>{time}</small></div>
              ))}
            </div>
            <div className="food-screen-callout"><Camera /> 用照片留下这一餐</div>
          </>
        )}
        {screen === 'illustration' && (
          <>
            <small>晚餐 · 19:10</small>
            <strong>一碗热汤面</strong>
            <figure className="food-screen-polaroid">
              <img src={foodNotePhoto} alt="红汤面样例" />
              <figcaption><Sparkles /> 暖色手账</figcaption>
            </figure>
            <span className="food-screen-note">暖汤和青菜，给今天收个尾。</span>
          </>
        )}
      </div>
      <div className="food-screen-tabbar"><span><House /> 今天</span><span><CalendarDays /> 日历</span></div>
    </div>
  );
}

export function MobileScreen({ screenshot, loading = 'lazy' }: { screenshot: CraftScreenshot; loading?: 'eager' | 'lazy' }) {
  return 'src' in screenshot
    ? <img className="mobile-phone-media" src={screenshot.src} alt={screenshot.alt} loading={loading} decoding="async" />
    : <FoodNoteMockScreen screen={screenshot.mock} />;
}

export function MobileShowcaseStage({ project, reduceMotion, onPreview }: {
  project: MobileCraftProject;
  reduceMotion: boolean;
  onPreview: (index: number) => void;
}) {
  const railRef = useRef<HTMLUListElement>(null);
  const centerRef = useRef<HTMLLIElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [videoMounted, setVideoMounted] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoEnabled = videoMounted && !reduceMotion && !videoFailed && Boolean(project.demoVideo);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setVideoMounted(true);
    }, { threshold: 0.14 });
    observer.observe(rail);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoEnabled) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.25 });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [videoEnabled]);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 767px)');
    const positionCenter = () => {
      const rail = railRef.current;
      const center = centerRef.current;
      if (narrow.matches && rail && center) {
        rail.scrollTo({ left: center.offsetLeft - (rail.clientWidth - center.clientWidth) / 2, behavior: 'instant' });
      }
    };
    positionCenter();
    narrow.addEventListener('change', positionCenter);
    return () => narrow.removeEventListener('change', positionCenter);
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || !visible || reduceMotion) return;
    let frame = 0;
    function update() {
      frame = 0;
      if (!rail) return;
      const { top, height } = rail.getBoundingClientRect();
      const offset = (window.innerHeight / 2 - top - height / 2) / window.innerHeight;
      rail.style.setProperty('--phone-parallax', `${Math.max(-1, Math.min(1, offset * 2)) * 16}px`);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      rail.style.removeProperty('--phone-parallax');
    };
  }, [visible, reduceMotion]);

  return (
    <div className="mobile-showcase-stage" data-project={project.id} aria-label={`${project.title} 手机画廊`}>
      <ul className="mobile-stage-rail" ref={railRef}>
        {project.screenshots.map((screenshot, index) => {
          const center = index === 2;
          const video = center && videoEnabled;
          const recording = center && Boolean(project.demoVideo);
          return (
            <li key={screenshot.title} ref={center ? centerRef : undefined} className="mobile-phone-slot" data-center={center || undefined}>
              <div className="mobile-phone-card">
                <div className="mobile-phone-frame">
                  <div className="mobile-phone-display" aria-hidden="true">
                    {video ? (
                      <video
                        className="mobile-phone-media"
                        ref={videoRef}
                        src={project.demoVideo}
                        poster={'src' in screenshot ? screenshot.src : undefined}
                        autoPlay
                        loop
                        muted
                        playsInline
                        preload="none"
                        onError={() => setVideoFailed(true)}
                      />
                    ) : <MobileScreen screenshot={screenshot} />}
                  </div>
                </div>
                <button type="button" className="mobile-phone-button" aria-haspopup="dialog" aria-label={
                  recording ? `播放${project.title}实机录屏` : `放大查看${screenshot.title}`
                } onClick={() => onPreview(index)}>
                  <span className="mobile-phone-label">
                    {recording ? <Play size={12} /> : <ArrowUpRight size={13} />}
                    {recording ? '实机录屏' : screenshot.title}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mobile-stage-hint">滑动查看其他画面</p>
    </div>
  );
}
