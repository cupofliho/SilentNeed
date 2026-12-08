import { useEffect, useRef, useState } from "react";

type Props = {
  onCapture: (file: File) => void;
  onClose: () => void;
};

type Status = "idle" | "requesting" | "live" | "error";

function cameraError(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "Camera permission was blocked. Allow the camera in your browser settings, or choose a photo instead.";
      case "NotFoundError":
        return "No camera was found on this device. Choose a photo instead.";
      case "NotReadableError":
        return "The camera is already in use. Close the other app and try again.";
      case "OverconstrainedError":
        return "The camera could not meet the requested settings. Try again.";
      default:
        return "Could not start the camera. Choose a photo instead.";
    }
  }
  return "Could not start the camera. Choose a photo instead.";
}

export default function CameraCapture({ onCapture, onClose }: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (status !== "live") return;
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => {
      // Autoplay can be blocked; the user can still take a photo once the
      // video frame is available.
    });
  }, [status]);

  async function startCamera() {
    if (!window.isSecureContext) {
      setError(
        "Camera access needs a secure connection (HTTPS or localhost). Open the app over HTTPS, or choose a photo instead.",
      );
      setStatus("error");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "This browser cannot open the in-app camera. Choose a photo instead.",
      );
      setStatus("error");
      return;
    }

    setStatus("requesting");
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setStatus("live");
    } catch (caught) {
      setError(cameraError(caught));
      setStatus("error");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus("idle");
    setError(null);
  }

  function takePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement("canvas");
    const maxWidth = 1600;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Could not read the photo. Try again.");
        return;
      }
      const file = new File([blob], "camera-photo.jpg", {
        type: "image/jpeg",
      });
      stopCamera();
      onCapture(file);
    }, "image/jpeg", 0.9);
  }

  return (
    <div className="camera-panel" role="dialog" aria-label="Take a photo">
      <div className="camera-head">
        <h2>Take a photo</h2>
        <button
          type="button"
          className="button button-ghost"
          onClick={() => {
            stopCamera();
            onClose();
          }}
        >
          Cancel
        </button>
      </div>

      {status === "idle" && (
        <div className="camera-start">
          <p>
            Point the camera at the facility, entrance, kiosk, bus stop or
            street. The app will use one frame to estimate access barriers.
          </p>
          <button type="button" className="button" onClick={startCamera}>
            Turn on camera
          </button>
          <button type="button" className="button button-ghost" onClick={onClose}>
            Choose a photo instead
          </button>
        </div>
      )}

      {status === "requesting" && (
        <div className="camera-start">
          <p>Requesting camera access…</p>
        </div>
      )}

      {(status === "live" || status === "error") && (
        <div className="camera-view">
          {status === "live" ? (
            <video
              ref={videoRef}
              className="camera-video"
              autoPlay
              playsInline
              muted
            />
          ) : (
            <div className="camera-error">
              <strong>Camera unavailable</strong>
              <p>{error}</p>
            </div>
          )}
          {status === "live" && <div className="camera-guide" aria-hidden="true" />}
        </div>
      )}

      {status === "live" && (
        <div className="camera-actions">
          <button
            type="button"
            className="button button-ghost"
            onClick={stopCamera}
          >
            Stop
          </button>
          <button
            type="button"
            className="camera-shutter"
            onClick={takePhoto}
            aria-label="Take photo"
          >
            <span />
          </button>
          <button
            type="button"
            className="button button-ghost"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {status === "error" && (
        <div className="camera-actions">
          <button type="button" className="button" onClick={startCamera}>
            Try again
          </button>
          <button
            type="button"
            className="button button-ghost"
            onClick={onClose}
          >
            Choose a photo instead
          </button>
        </div>
      )}
    </div>
  );
}