import type { KeyboardEvent } from "react";

export function handleEditorFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
  const { currentTarget: form, nativeEvent, target } = event;
  if (
    event.key !== "Enter" ||
    event.defaultPrevented ||
    nativeEvent.isComposing ||
    nativeEvent.keyCode === 229 ||
    !form.contains(target as Node)
  ) {
    return;
  }

  if (event.metaKey || event.ctrlKey) {
    // Handle the save shortcut before the embedded editor's key bindings.
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) {
      form.requestSubmit();
    }
    return;
  }

  // Suppress implicit saving while typing. Other controls keep their native Enter behavior.
  if (target instanceof HTMLInputElement && target.form === form &&
      (target.type === "text" || target.type === "url" || target.type === "search")) {
    event.preventDefault();
  }
}
