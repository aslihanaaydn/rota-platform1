const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const config = {
  API_URL,
  ROTATAKIP_WEB_URL:
    import.meta.env.VITE_ROTATAKIP_WEB_URL ||
    `${window.location.protocol}//${window.location.hostname}:5174`,
  SOCKET_URL:
    import.meta.env.VITE_SOCKET_URL ||
    API_URL.replace(/\/api\/?$/, "") + "/chat",
};

export default config;
