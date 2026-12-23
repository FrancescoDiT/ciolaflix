import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** Replaces the async components inside an element with what they produce, as the server would. */
export async function onServer(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(onServer));
  if (!isValidElement(node)) return node;
  const { type, props } = node as ReactElement<{ children?: ReactNode }>;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") {
    return onServer(await (type as (props: object) => Promise<ReactNode>)(props));
  }
  const children = await onServer(props.children);
  return children === undefined ? node : cloneElement(node, {}, ...[children].flat());
}
