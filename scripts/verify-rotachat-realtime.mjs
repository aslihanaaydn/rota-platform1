const apiUrl = (
  process.env.ROTACHAT_API_URL ?? "http://127.0.0.1:3000/api"
).replace(/\/$/, "");
const socketUrl = (
  process.env.ROTACHAT_SOCKET_URL ?? "http://127.0.0.1:3000/chat"
).replace(/\/$/, "");
const password = process.env.ROTAPLATFORM_DEMO_PASSWORD ?? "rota1234";
let io;

async function request(path, init = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      `${init.method ?? "GET"} ${path} failed (${response.status}): ${
        payload?.message ?? "unknown error"
      }`,
    );
  }
  return payload?.success === true && "data" in payload
    ? payload.data
    : payload;
}

async function login(email) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const socket = io(socketUrl, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: false,
    });
    const timeout = setTimeout(() => {
      socket.disconnect();
      reject(new Error("Socket connection timed out."));
    }, 5_000);
    socket.once("connect", () => {
      clearTimeout(timeout);
      resolve(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      socket.disconnect();
      reject(error);
    });
  });
}

function waitForEvent(socket, eventName) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`${eventName} was not received within 5 seconds.`));
    }, 5_000);
    const onEvent = (payload) => {
      clearTimeout(timeout);
      resolve(payload);
    };
    socket.once(eventName, onEvent);
  });
}

const [admin, personnel] = await Promise.all([
  login("emir.admin@rota.demo"),
  login("asli.personel@rota.demo"),
]);
({ io } = await import("socket.io-client"));
const adminSocket = await connect(admin.accessToken);

try {
  const createdEvent = waitForEvent(adminSocket, "ticket:created");
  const ticket = await request("/tickets", {
    method: "POST",
    headers: { Authorization: `Bearer ${personnel.accessToken}` },
    body: JSON.stringify({
      subject: `Realtime smoke ${Date.now()}`,
      message: "Automated Socket.IO delivery verification.",
      priority: "low",
    }),
  });
  const event = await createdEvent;
  if (
    event.ticketId !== ticket.id ||
    event.requesterId !== ticket.requesterId
  ) {
    throw new Error("ticket:created payload did not match the REST response.");
  }

  const claimedTicket = await request(`/tickets/${ticket.id}/claim`, {
    method: "POST",
    headers: { Authorization: `Bearer ${admin.accessToken}` },
    body: JSON.stringify({ expectedVersion: ticket.version }),
  });
  await request(`/tickets/${ticket.id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${admin.accessToken}` },
    body: JSON.stringify({
      expectedVersion: claimedTicket.version,
      status: "closed",
      adminNote: "Automated realtime smoke completed.",
    }),
  });
  console.log(`rotachat_ticket_realtime=PASS ticket=${ticket.id}`);
} finally {
  adminSocket.disconnect();
  await new Promise((resolve) => setTimeout(resolve, 50));
}
