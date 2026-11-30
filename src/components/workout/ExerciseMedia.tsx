import { useEffect, useMemo, useState, type ImgHTMLAttributes, type SyntheticEvent, type VideoHTMLAttributes } from 'react';
import type { ExerciseRemoteMedia } from '../../services/exerciseVideos';
import { resolveApiMediaUrl } from '../../services/workoutMedia';

type ExerciseMediaProps = {
  src: string;
  mediaType?: ExerciseRemoteMedia['mediaType'] | null;
  sources?: ExerciseRemoteMedia[] | null;
  alt?: string;
  className?: string;
  poster?: string;
  staticPreview?: boolean;
  videoProps?: Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'poster' | 'className'>;
  imageProps?: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'className'>;
};

const normalizeMediaType = (value: ExerciseMediaProps['mediaType']) => {
  const key = String(value || '').trim().toLowerCase();
  if (key === 'gif' || key === 'image') return 'image';
  return 'video';
};

const normalizeSources = (
  src: string,
  mediaType: ExerciseMediaProps['mediaType'],
  sources?: ExerciseRemoteMedia[] | null,
) => {
  const seen = new Set<string>();
  const result: Array<{ src: string; mediaType: ExerciseMediaProps['mediaType'] }> = [];

  const add = (nextSrc?: string | null, nextMediaType?: ExerciseMediaProps['mediaType']) => {
    const cleanSrc = resolveApiMediaUrl(String(nextSrc || '').trim());
    if (!cleanSrc || seen.has(cleanSrc)) return;
    seen.add(cleanSrc);
    result.push({ src: cleanSrc, mediaType: nextMediaType || mediaType || 'video' });
  };

  add(src, mediaType);
  (Array.isArray(sources) ? sources : []).forEach((source) => add(source?.url, source?.mediaType));
  return result;
};

export function ExerciseMedia({
  src,
  mediaType,
  sources,
  alt = 'Exercise media',
  className,
  poster,
  staticPreview = false,
  videoProps,
  imageProps,
}: ExerciseMediaProps) {
  const mediaSources = useMemo(() => normalizeSources(src, mediaType, sources), [src, mediaType, sources]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const activeSource = mediaSources[sourceIndex] || mediaSources[0] || { src, mediaType };

  useEffect(() => {
    setSourceIndex(0);
  }, [mediaSources]);

  const handleLoadError = () => {
    setSourceIndex((current) => (
      current + 1 < mediaSources.length ? current + 1 : current
    ));
  };

  const playPreview = (event: SyntheticEvent<HTMLVideoElement>) => {
    if (!videoProps?.autoPlay) return;

    const video = event.currentTarget;
    video.muted = true;
    const playResult = video.play();
    if (playResult && typeof playResult.catch === 'function') {
      playResult.catch(() => {
        // Some browsers still block autoplay until the element is visible or interacted with.
      });
    }
  };

  if (normalizeMediaType(activeSource.mediaType) === 'image') {
    const imageSource = staticPreview && poster ? poster : src;

    return (
      <img
        src={staticPreview && poster ? imageSource : activeSource.src}
        alt={alt}
        className={className}
        loading="lazy"
        onError={handleLoadError}
        {...imageProps}
      />
    );
  }

  return (
    <video
      src={activeSource.src}
      poster={poster}
      className={className}
      muted
      loop
      playsInline
      preload={videoProps?.autoPlay ? 'auto' : 'metadata'}
      onCanPlay={playPreview}
      onLoadedData={playPreview}
      onError={handleLoadError}
      {...videoProps}
    />
  );
}
