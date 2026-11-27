// ============================================================
// HOMUNCULUS — STATUS RAIL
// ============================================================
// The thin strip at the bottom of every screen: serial link state,
// device firmware heartbeat, camera state. Presentational — state
// comes from props.

export default function StatusRail({
  serialStatus,
  deviceInfo,
  cameraStatus,
  onConnect,
  onDisconnect,
}) {
  const serialClass =
    serialStatus === 'connected'
      ? 'ok'
      : serialStatus === 'connecting'
        ? 'warn'
        : serialStatus === 'error'
          ? 'bad'
          : '';
  const cameraClass =
    cameraStatus === 'running'
      ? 'ok'
      : cameraStatus === 'loading'
        ? 'warn'
        : cameraStatus === 'error'
          ? 'bad'
          : '';

  return (
    <footer className="status-rail">
      <span className={`pill ${serialClass}`}>
        <span className="dot" aria-hidden="true" />
        spinal link: {serialStatus}
      </span>
      {deviceInfo && (
        <span className={`pill ${deviceInfo.pca9685 === 'ok' ? 'ok' : 'bad'}`}>
          fw {deviceInfo.fw} · pca9685 {deviceInfo.pca9685}
        </span>
      )}
      {typeof cameraStatus === 'string' && (
        <span className={`pill ${cameraClass}`}>
          <span className="dot" aria-hidden="true" />
          eyes: {cameraStatus}
        </span>
      )}
      <span className="spacer" />
      {serialStatus === 'connected' ? (
        <button type="button" className="ghost-btn" onClick={onDisconnect}>
          disconnect
        </button>
      ) : (
        <button
          type="button"
          className="ghost-btn"
          onClick={onConnect}
          disabled={serialStatus === 'connecting'}
        >
          connect puppet
        </button>
      )}
    </footer>
  );
}
