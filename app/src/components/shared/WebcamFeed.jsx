// ============================================================
// HOMUNCULUS — WEBCAM FEED
// ============================================================
// A fixed-aspect media stack: <video> under a transparent <canvas>
// for the skeleton overlay, under any React children (banners,
// judgement popups). When `mirrored`, both media layers flip
// horizontally so it feels like a mirror; overlays drawn by React
// children are NOT flipped.
import { forwardRef } from 'react';

const WebcamFeed = forwardRef(function WebcamFeed(
  { videoRef, canvasRef, mirrored = true, className = '', children },
  _ref,
) {
  return (
    <div className={`webcam-feed ${className}`}>
      <div className={`media-stack ${mirrored ? 'mirrored' : ''}`}>
        <video ref={videoRef} playsInline muted autoPlay />
        <canvas ref={canvasRef} />
      </div>
      {children}
    </div>
  );
});

export default WebcamFeed;
