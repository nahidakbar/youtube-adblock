(() => {
  const CHANNEL = "youtube-ad-shield";
  const PLAYER_PATHS = [
    "/youtubei/v1/player",
    "/youtubei/v1/next"
  ];

  let enabled = true;

  const isTargetUrl = (input) => {
    const rawUrl = typeof input === "string" ? input : input?.url;
    if (!rawUrl) {
      return false;
    }

    try {
      const url = new URL(rawUrl, location.href);
      return url.hostname.endsWith("youtube.com") && PLAYER_PATHS.some((path) => url.pathname.includes(path));
    } catch {
      return false;
    }
  };

  const scrub = (value, depth = 0) => {
    if (!enabled || depth > 20 || value == null) {
      return value;
    }

    if (Array.isArray(value)) {
      return value
        .map((item) => scrub(item, depth + 1))
        .filter((item) => item != null && !looksLikeAdObject(item));
    }

    if (typeof value !== "object") {
      return value;
    }

    if (looksLikeAdObject(value)) {
      return undefined;
    }

    for (const key of Object.keys(value)) {
      if (isAdKey(key)) {
        delete value[key];
        continue;
      }

      const next = scrub(value[key], depth + 1);
      if (next === undefined) {
        delete value[key];
      } else {
        value[key] = next;
      }
    }

    return value;
  };

  const isAdKey = (key) => {
    const normalized = key.toLowerCase();
    return normalized.includes("adplacement") ||
      normalized.includes("adslot") ||
      normalized.includes("playerad") ||
      normalized.includes("promoted") ||
      normalized === "adbreakheartbeatparams" ||
      normalized === "adbreakserviceparams" ||
      normalized === "instreamadplayeroverlayrenderer";
  };

  const looksLikeAdObject = (value) => {
    if (!value || typeof value !== "object") {
      return false;
    }

    const keys = Object.keys(value).join(" ").toLowerCase();
    return keys.includes("promotedsparkles") ||
      keys.includes("displayad") ||
      keys.includes("companionad") ||
      keys.includes("playerlegacydesktopwatchadsrenderer") ||
      keys.includes("instreamadplayeroverlayrenderer");
  };

  const rewriteJsonResponse = async (response) => {
    const contentType = response.headers.get("content-type") || "";
    if (!enabled || !contentType.includes("application/json")) {
      return response;
    }

    try {
      const json = await response.clone().json();
      const body = JSON.stringify(scrub(json) ?? json);
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      });
    } catch {
      return response;
    }
  };

  const nativeFetch = window.fetch;
  window.fetch = async function patchedFetch(...args) {
    const response = await nativeFetch.apply(this, args);
    return isTargetUrl(args[0]) ? rewriteJsonResponse(response) : response;
  };

  const nativeOpen = XMLHttpRequest.prototype.open;
  const nativeSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
    this.__ytasShouldScrub = isTargetUrl(url);
    return nativeOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function patchedSend(...args) {
    if (this.__ytasShouldScrub) {
      this.addEventListener("readystatechange", () => {
        if (!enabled || this.readyState !== 4) {
          return;
        }

        const contentType = this.getResponseHeader("content-type") || "";
        if (!contentType.includes("application/json")) {
          return;
        }

        try {
          const scrubbed = JSON.stringify(scrub(JSON.parse(this.responseText)));
          Object.defineProperty(this, "responseText", { value: scrubbed });
          Object.defineProperty(this, "response", { value: scrubbed });
        } catch {
          // Leave the native response untouched if YouTube changes the payload.
        }
      });
    }

    return nativeSend.apply(this, args);
  };

  window.addEventListener("message", (event) => {
    if (event.source === window && event.data?.source === CHANNEL) {
      enabled = event.data.enabled !== false;
    }
  });
})();
