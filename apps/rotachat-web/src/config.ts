const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const config = {
  API_URL,
  SOCKET_URL:
    import.meta.env.VITE_SOCKET_URL ||
    API_URL.replace(/\/api\/?$/, "") + "/chat",
};

export default config;
