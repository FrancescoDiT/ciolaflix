import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderApp } from "@/test/render";
import { Tabs, TabsList } from "./tabs";

const TABS = [
  { value: "one", label: "One" },
  { value: "two", label: "Two" },
];

function open() {
  const onChange = vi.fn();
  const { user } = renderApp(
    <Tabs value="one" onValueChange={onChange}>
      <TabsList tabs={TABS} value="one" onValueChange={onChange} />
    </Tabs>,
  );
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  return { user, onChange, focus };
}

it("a tab pressed with the mouse takes the focus without the outline of the keyboard", async () => {
  const { user, onChange, focus } = open();
  await user.click(screen.getByRole("tab", { name: "Two" }));
  expect(focus.mock.calls[0]).toEqual([{ focusVisible: false }]);
  expect(screen.getByRole("tab", { name: "Two" })).toHaveFocus();
  expect(onChange).toHaveBeenCalledWith("two");
});

it("the arrows of the keyboard keep it, and the other buttons of the mouse do nothing", async () => {
  const { user, focus } = open();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Two" }), { button: 2 });
  expect(focus).not.toHaveBeenCalled();
  await user.tab();
  await user.keyboard("{ArrowRight}");
  await vi.waitFor(() => expect(screen.getByRole("tab", { name: "Two" })).toHaveFocus());
  expect(focus).not.toHaveBeenCalledWith(expect.objectContaining({ focusVisible: false }));
});
