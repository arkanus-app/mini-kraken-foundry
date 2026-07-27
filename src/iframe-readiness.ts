type BridgeIframe = Pick<HTMLIFrameElement, "contentWindow" | "src">;

export const isIframeReadyForBridge = (iframe: BridgeIframe, targetOrigin: string) => {
  try {
    if (new URL(iframe.src).origin !== targetOrigin) return false;
  } catch {
    return false;
  }

  if (!iframe.contentWindow) return false;

  try {
    return iframe.contentWindow.location.origin === targetOrigin;
  } catch {
    // Reading location throws only after the iframe has reached a
    // cross-origin document. Its declared src was validated above.
    return true;
  }
};
