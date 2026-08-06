import React from "react";
import { act, render } from "@testing-library/react";
import { vi } from "vitest";
import Archive from "./Archive";

vi.mock("./ChatUser", () => ({
  default: ({ user }: { user: { id: string } }) => <li>{user.id}</li>,
}));

vi.mock("./ChatChannel", () => ({
  default: ({ channel }: { channel: { id: string } }) => <li>{channel.id}</li>,
}));

describe("Archive", () => {
  it("loads the next page when the archive sentinel enters view", () => {
    let intersectionCallback: IntersectionObserverCallback | undefined;
    const disconnect = vi.fn();

    class IntersectionObserverMock {
      constructor(callback: IntersectionObserverCallback) {
        intersectionCallback = callback;
      }

      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnect;
      takeRecords = vi.fn(() => []);
      root = null;
      rootMargin = "160px";
      thresholds = [0];
    }

    vi.stubGlobal("IntersectionObserver", IntersectionObserverMock);
    const onLoadMore = vi.fn();

    const { unmount } = render(
      <Archive
        archiveContacts={[]}
        selectedChat=""
        onSelectChat={vi.fn()}
        hasMore
        onLoadMore={onLoadMore}
      />,
    );

    act(() => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(onLoadMore).toHaveBeenCalledTimes(1);
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
