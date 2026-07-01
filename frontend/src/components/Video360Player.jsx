import React, { useEffect, useRef } from "react";
import { Viewer } from "@photo-sphere-viewer/core";
import { VideoPlugin } from "@photo-sphere-viewer/video-plugin";
import "@photo-sphere-viewer/core/index.css";
import "@photo-sphere-viewer/video-plugin/index.css";

export const Video360Player = ({ src, className = "" }) => {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    viewerRef.current = new Viewer({
      container: containerRef.current,
      plugins: [
        [
          VideoPlugin,
          {
            muted: false,
            autoplay: false,
          },
        ],
      ],
      navbar: ["zoom", "move", "fullscreen"],
    });
    const videoPlugin = viewerRef.current.getPlugin(VideoPlugin);
    videoPlugin.setVideo({ source: src });
    return () => {
      try { viewerRef.current?.destroy(); } catch (e) { void e; }
      viewerRef.current = null;
    };
  }, [src]);

  return <div ref={containerRef} className={`w-full aspect-video bg-black ${className}`} data-testid="video-360-player" />;
};
