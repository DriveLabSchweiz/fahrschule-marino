// Seek only the latest requested frame. Assigning currentTime on every scroll
// event can cancel the preceding seek before Safari has painted even one frame.
export function makeFilm(layer: HTMLElement) {
  const video = layer.querySelector('video')!;
  const lowData = (navigator as Navigator & {connection?: {saveData: boolean}}).connection?.saveData;
  const playable = video.canPlayType('video/mp4');
  let requested = 0;
  let intro = layer.dataset.plate === 'lake';
  let initialTime = 0;

  function seek() {
    if (intro || video.readyState < 1 || video.seeking || video.error) return;
    const time = initialTime + (4.94 - initialTime) * requested;
    if (Math.abs(video.currentTime - time) >= 1 / 48) video.currentTime = time;
  }

  function endIntro() {
    if (!intro) return;
    intro = false;
    video.pause();
    initialTime = Math.min(video.currentTime, 1.65);
    seek();
  }

  video.addEventListener('seeked', seek);
  video.addEventListener('timeupdate', () => {
    if (intro && video.currentTime >= 1.45) endIntro();
  });
  video.addEventListener('loadeddata', () => {
    if (intro && !document.hidden) video.play().catch(endIntro);
    else endIntro();
    seek();
    video.toggleAttribute('data-ready', true);
  });
  video.addEventListener('error', () => video.removeAttribute('data-ready'));

  return {
    update(opacity: number, progress: number, preload: boolean) {
      layer.style.opacity = String(opacity);
      if (lowData || !playable) return;
      if (!video.src && preload && !document.hidden) {
        const small = matchMedia('(max-width: 900px)').matches;
        video.muted = true;
        video.preload = 'auto';
        video.src = '/filme/' + video.dataset.film + (small ? '-630.mp4' : '-1080.mp4');
      }
      if (intro && (progress > 0 || opacity === 0 || document.hidden)) endIntro();
      if (opacity === 0) return;
      requested = Math.min(1, Math.max(0, progress));
      seek();
    },
    reset() {
      endIntro();
      video.removeAttribute('data-ready');
      video.removeAttribute('src');
      video.load();
      layer.removeAttribute('style');
    },
  };
}
