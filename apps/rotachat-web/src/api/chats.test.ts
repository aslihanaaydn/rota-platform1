import { vi } from "vitest";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));

vi.mock("./apiCore", () => ({
  APIClient: class {
    get = apiGet;
  },
}));

import {
  getChannelDetails,
  getChannels,
  getChatUserConversations,
} from "./chats";

describe("chat conversation queries", () => {
  beforeEach(() => {
    apiGet.mockReset();
    localStorage.setItem("authUser", JSON.stringify({ id: "current-user" }));
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("requests only active conversations for the main chat lists", async () => {
    apiGet.mockImplementation((url: string) => {
      if (url === "/users") return Promise.resolve([]);
      if (url === "/conversations") {
        return Promise.resolve({
          items: [
            {
              id: "active-group",
              type: "group",
              name: "Active work",
              participants: [],
            },
          ],
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    await expect(getChannels()).resolves.toEqual([
      expect.objectContaining({ id: "active-group", isChannel: true }),
    ]);
    expect(apiGet).toHaveBeenCalledWith("/conversations", {
      params: { archived: false, limit: 100 },
    });
  });

  it("loads an archived conversation detail directly by id", async () => {
    apiGet.mockImplementation((url: string) => {
      if (url === "/users") return Promise.resolve([]);
      if (url === "/conversations/archived-group") {
        return Promise.resolve({
          id: "archived-group",
          type: "group",
          name: "Archived work",
          status: "archived",
          participants: [],
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    await expect(getChannelDetails("archived-group")).resolves.toMatchObject({
      id: "archived-group",
      name: "Archived work",
      status: "archived",
    });
    expect(apiGet).not.toHaveBeenCalledWith(
      "/conversations",
      expect.anything(),
    );
  });

  it("loads the message page containing an older bookmarked message", async () => {
    apiGet.mockImplementation((url: string) => {
      if (url === "/users") return Promise.resolve([]);
      if (url === "/conversations/archived-group/messages") {
        return Promise.resolve({ items: [] });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    await getChatUserConversations("archived-group", {
      before: "2026-08-01T12:00:00.001Z",
    });

    expect(apiGet).toHaveBeenCalledWith(
      "/conversations/archived-group/messages",
      {
        params: {
          limit: 100,
          before: "2026-08-01T12:00:00.001Z",
        },
      },
    );
  });
});
