(() => {
  const SETTINGS_KEY = "enabled";
  const ENABLED_CLASS = "ytas-active";
  const AD_SELECTORS = [
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-skip-ad-button",
    "button[class*='ytp-ad-skip']",
    "ytd-ad-slot-renderer",
    "ytd-display-ad-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytd-promoted-video-renderer",
    "ytd-compact-promoted-video-renderer",
    "ytd-in-feed-ad-layout-renderer",
    ".ytp-ad-overlay-container",
    ".ytp-ad-text-overlay",
    ".ytp-ad-image-overlay"
  ];

  let enabled = true;
  let sweepTimer = 0;
  const reportedNodes = new WeakSet();
  let pendingBlockedCount = 0;
  let reportTimer = 0;

  const getEnabled = async () => {
    try {
      const data = await chrome.storage.local.get({ [SETTINGS_KEY]: true });
      return data[SETTINGS_KEY] !== false;
    } catch {
      return true;
    }
  };

  const removeNode = (node) => {
    if (node && node.parentNode) {
      reportBlocked(node);
      node.remove();
    }
  };

  const reportBlocked = (node) => {
    if (node && reportedNodes.has(node)) {
      return;
    }

    if (node) {
      reportedNodes.add(node);
    }

    pendingBlockedCount += 1;

    if (reportTimer) {
      return;
    }

    reportTimer = window.setTimeout(() => {
      const count = pendingBlockedCount;
      pendingBlockedCount = 0;
      reportTimer = 0;
      chrome.runtime.sendMessage({ type: "ads-blocked", count }).catch(() => {});
    }, 250);
  };

  const clickSkipButtons = () => {
    for (const selector of AD_SELECTORS.slice(0, 4)) {
      document.querySelectorAll(selector).forEach((button) => {
        if (button instanceof HTMLElement) {
          reportBlocked(button);
          button.click();
        }
      });
    }
  };

  const removeAdElements = () => {
    for (const selector of AD_SELECTORS.slice(4)) {
      document.querySelectorAll(selector).forEach(removeNode);
    }
  };

  const accelerateAdVideo = () => {
    const player = document.querySelector(".html5-video-player");
    const isAdShowing = player?.classList.contains("ad-showing") || document.querySelector(".ad-showing");
    if (!isAdShowing) {
      return;
    }

    document.querySelectorAll("video").forEach((video) => {
      if (!(video instanceof HTMLVideoElement)) {
        return;
      }

      video.muted = true;
      video.playbackRate = 16;

      if (Number.isFinite(video.duration) && video.duration > 0) {
        reportBlocked(video);
        video.currentTime = Math.max(video.currentTime, video.duration - 0.25);
      }
    });
  };

  const sweep = () => {
    if (!enabled) {
      return;
    }

    document.documentElement.classList.add(ENABLED_CLASS);
    clickSkipButtons();
    removeAdElements();
    accelerateAdVideo();
  };

  const scheduleSweep = () => {
    if (sweepTimer) {
      return;
    }

    sweepTimer = window.setTimeout(() => {
      sweepTimer = 0;
      sweep();
    }, 100);
  };

  const resetBadge = () => {
    chrome.runtime.sendMessage({ type: "reset-badge" }).catch(() => {});
  };

  const applyEnabled = (value) => {
    enabled = value !== false;
    document.documentElement.classList.toggle(ENABLED_CLASS, enabled);
    window.postMessage({ source: "youtube-ad-shield", enabled }, window.location.origin);
    if (enabled) {
      sweep();
    }
  };

  getEnabled().then(applyEnabled);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && SETTINGS_KEY in changes) {
      applyEnabled(changes[SETTINGS_KEY].newValue);
    }
  });

  new MutationObserver(scheduleSweep).observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  window.addEventListener("yt-navigate-finish", sweep, true);
  window.addEventListener("yt-navigate-start", resetBadge, true);
  window.addEventListener("load", sweep, true);
  window.addEventListener("pageshow", resetBadge, true);
  window.setInterval(sweep, 1000);
})();
