export function parseRoute() {
  const hash = window.location.hash.replace(/^#/, "");
  const path = window.location.pathname;
  const pathHost = path.match(/\/host(?:\/([^/]*))?\/?$/);

  if (hash === "/host" || hash === "host") return { page: "host", id: null };
  if (hash.startsWith("/host/")) {
    return { page: "host", id: decodeURIComponent(hash.slice("/host/".length)) || null };
  }
  if (pathHost) {
    return {
      page: "host",
      id: pathHost[1] ? decodeURIComponent(pathHost[1]) : null,
    };
  }
  return { page: "game", id: null };
}

export function openHash(hash) {
  if (window.location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  window.location.hash = hash;
}
