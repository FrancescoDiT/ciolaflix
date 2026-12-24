import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePlayerMessages } from "./use-player-messages";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "player.example.org"));
afterEach(() => vi.unstubAllEnvs());

const DATA = { event: "timeupdate", currentTime: 12.5, duration: 30, video_id: 27205 };
const MESSAGE = { type: "PLAYER_EVENT", data: DATA };

function setUp() {
  const onEvent = vi.fn();
  function Listener() {
    const frameRef = useRef<HTMLIFrameElement>(null);
    usePlayerMessages(frameRef, onEvent);
    return <iframe ref={frameRef} title="Player" />;
  }
  const view = render(<Listener />);
  const frame = view.getByTitle("Player") as HTMLIFrameElement;
  const post = (init: MessageEventInit = {}) =>
    window.dispatchEvent(
      new MessageEvent("message", { data: MESSAGE, origin: "https://player.example.org", source: frame.contentWindow, ...init }),
    );
  return { ...view, onEvent, frame, post };
}

it.each(["play", "pause", "seeked", "ended", "timeupdate"])("takes a %s from its frame", (event) => {
  const { post, onEvent } = setUp();
  post({ data: { type: "PLAYER_EVENT", data: { ...DATA, event } } });
  expect(onEvent).toHaveBeenCalledExactlyOnceWith({ ...DATA, event });
});

it("ignores other origins", () => {
  const { post, onEvent } = setUp();
  post({ origin: "https://other.example.com" });
  post({ origin: "null" });
  post({ origin: "" });
  expect(onEvent).not.toHaveBeenCalled();
});

it("ignores other senders, this page included", () => {
  const { post, onEvent } = setUp();
  const other = document.body.appendChild(document.createElement("iframe"));
  post({ source: other.contentWindow });
  post({ source: window });
  post({ source: null });
  other.remove();
  expect(onEvent).not.toHaveBeenCalled();
});

it("a frame that is gone does not match a message without a sender", () => {
  const { post, onEvent, frame } = setUp();
  const parent = frame.parentElement;
  frame.remove();
  expect(frame.contentWindow).toBeNull();
  post({ source: null });
  parent?.append(frame);
  expect(onEvent).not.toHaveBeenCalled();
});

it.each([
  ["text", JSON.stringify(MESSAGE)],
  ["nothing", null],
  ["another type", { ...MESSAGE, type: "OTHER" }],
  ["no data", { type: "PLAYER_EVENT" }],
  ["an unknown event", { ...MESSAGE, data: { ...DATA, event: "volume" } }],
  ["a time that is not a number", { ...MESSAGE, data: { ...DATA, currentTime: NaN } }],
  ["a negative time", { ...MESSAGE, data: { ...DATA, currentTime: -1 } }],
  ["a time written as text", { ...MESSAGE, data: { ...DATA, currentTime: "12" } }],
  ["an infinite duration", { ...MESSAGE, data: { ...DATA, duration: Infinity } }],
  ["no duration", { ...MESSAGE, data: { ...DATA, duration: 0 } }],
  ["no id", { ...MESSAGE, data: { ...DATA, video_id: undefined } }],
])("ignores %s", (_name, data) => {
  const { post, onEvent } = setUp();
  post({ data });
  expect(onEvent).not.toHaveBeenCalled();
});

it("stops listening when it closes", () => {
  const { post, onEvent, frame, unmount } = setUp();
  const source = frame.contentWindow;
  unmount();
  post({ source });
  expect(onEvent).not.toHaveBeenCalled();
});

it("accepts only the origin of the external player and rejects this site", () => {
  const { post, onEvent } = setUp();
  post({ origin: window.location.origin });
  post({ origin: "https://player.example.org.evil.example" });
  post({ origin: "null" });
  expect(onEvent).not.toHaveBeenCalled();

  post({ origin: "https://player.example.org:443" });
  expect(onEvent).toHaveBeenCalledExactlyOnceWith(DATA);
});

it("accepts external PLAYER_EVENT messages wrapped in event with a string video_id", () => {
  const { post, onEvent } = setUp();
  post({
    origin: "https://player.example.org",
    data: { type: "PLAYER_EVENT", event: { event: "timeupdate", currentTime: 24, duration: 8499.7, video_id: "805180" } },
  });
  expect(onEvent).toHaveBeenCalledExactlyOnceWith({
    event: "timeupdate",
    currentTime: 24,
    duration: 8499.7,
    video_id: 805180,
  });
});

it("without an external player nothing is listened to, this site included", () => {
  vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "");
  const { post, onEvent } = setUp();
  post();
  post({ origin: window.location.origin });
  expect(onEvent).not.toHaveBeenCalled();
});
