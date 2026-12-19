// Reordering of panels (tasks, stages): sliding animation and drag and drop.

const reorderDuration = 250; // ms

// Runs change() (which moves children of the container around) and slides the children
// from where they were shown to their new place. skip: a child to leave alone (the dragged one).
function animateReorder(container, change, skip = null) {
  const items = [...container.children].filter(el => el !== skip);
  const before = new Map(items.map(el => [el, el.getBoundingClientRect().top])); // as shown, mid-animation included
  change();
  const moved = [];
  for (const el of items) {
    el.style.transition = "none";
    el.style.transform = "";
    const delta = before.get(el) - el.getBoundingClientRect().top;
    if (Math.abs(delta) < 0.5)
      continue;
    el.style.transform = `translateY(${delta}px)`;
    moved.push(el);
  }
  if (!moved.length)
    return;
  container.offsetHeight; // apply the start positions before turning the transition on
  for (const el of moved) {
    el.style.transition = `transform ${reorderDuration}ms ease`;
    el.style.transform = "";
    el.addEventListener("transitionend", () => { el.style.transition = ""; }, { once: true });
  }
}

// Swaps a child of a container with its previous (direction -1) or next (+1) sibling, animated.
// sameGroup(a, b) can forbid the swap. Returns true if it moved.
function moveItem(item, direction, sameGroup = () => true) {
  const other = direction < 0 ? item.previousElementSibling : item.nextElementSibling;
  if (!other || !sameGroup(item, other))
    return false;
  animateReorder(item.parentNode, () => {
    if (direction < 0)
      item.parentNode.insertBefore(item, other);
    else
      other.after(item);
  });
  item.dispatchEvent(new CustomEvent("reorder", { bubbles: true }));
  return true;
}

// Children of the container can be dragged by their handle to a new place.
// Starts after the pointer moves a few pixels, so a plain click still works on the handle;
// inputs and buttons in the handle work as before.
// options.handle: selector of the handle inside a child
// options.sameGroup(a, b): whether two children may change places (children only move within
//   their run of neighbours of the same group)
// When the order changed, a bubbling "reorder" event is sent from the moved child.
function enableDragReorder(container, options) {
  const sameGroup = options.sameGroup || (() => true);
  const threshold = 5; // px
  const edge = 50; // px from the window edge where the page scrolls by itself
  let drag = null;

  container.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.pointerType === "touch") // touch keeps scrolling the page; the arrows still work
      return;
    const handle = e.target.closest(options.handle);
    if (!handle || !container.contains(handle) || e.target.closest("input, button, select, textarea"))
      return;
    let item = handle;
    while (item && item.parentNode !== container)
      item = item.parentNode;
    if (!item)
      return;
    drag = { item, handle, pointerId: e.pointerId, startY: e.pageY, lastClientY: e.clientY, started: false, startOrder: [...container.children] };
  });

  container.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId)
      return;
    drag.lastClientY = e.clientY;
    if (!drag.started) {
      if (Math.abs(e.pageY - drag.startY) < threshold)
        return;
      if (!startDrag()) {
        drag = null;
        return;
      }
    }
    e.preventDefault();
    follow();
  });

  container.addEventListener("pointerup", (e) => { if (drag && e.pointerId === drag.pointerId) endDrag(); });
  container.addEventListener("pointercancel", (e) => { if (drag && e.pointerId === drag.pointerId) endDrag(); });

  function startDrag() {
    const item = drag.item;
    // the run of neighbours it may move among
    let first = item, last = item;
    while (first.previousElementSibling && sameGroup(item, first.previousElementSibling))
      first = first.previousElementSibling;
    while (last.nextElementSibling && sameGroup(item, last.nextElementSibling))
      last = last.nextElementSibling;
    if (first === last) // nothing to change places with
      return false;
    drag.started = true;
    drag.spanTop = first.offsetTop;
    drag.spanBottom = last.offsetTop + last.offsetHeight;
    try { drag.handle.setPointerCapture(drag.pointerId); } catch (err) { } // keeps the moves coming when the pointer leaves the handle
    drag.startTop = item.offsetTop;
    item.style.transition = "none";
    item.classList.add("dragging");
    document.body.classList.add("dragging-panel");
    window.getSelection().removeAllRanges(); // text selected by the press before the drag began
    drag.frame = requestAnimationFrame(step);
    return true;
  }

  // every frame while dragging: scroll when the pointer is near the window's top or bottom edge
  function step() {
    if (!drag)
      return;
    const y = drag.lastClientY;
    let by = 0;
    if (y < edge)
      by = -Math.ceil((edge - y) / 4);
    else if (y > window.innerHeight - edge)
      by = Math.ceil((y - window.innerHeight + edge) / 4);
    if (by) {
      window.scrollBy(0, by);
      follow();
    }
    drag.frame = requestAnimationFrame(step);
  }

  // draw the item under the pointer and move it past the neighbours whose middle it crossed
  function follow() {
    const item = drag.item;
    let top = drag.startTop + (drag.lastClientY + window.scrollY - drag.startY); // where the item should be drawn
    // keep it near its group; its middle can reach the group's edges, so it can pass any neighbour
    top = Math.max(drag.spanTop - item.offsetHeight / 2, Math.min(top, drag.spanBottom - item.offsetHeight / 2));
    const middle = top + item.offsetHeight / 2;
    let target = null; // element to insert before, "end" = after the last one
    let prev = item.previousElementSibling, next = item.nextElementSibling;
    while (prev && sameGroup(item, prev) && middle < prev.offsetTop + prev.offsetHeight / 2) {
      target = prev;
      prev = prev.previousElementSibling;
    }
    if (target === null) {
      let after = null;
      while (next && sameGroup(item, next) && middle > next.offsetTop + next.offsetHeight / 2) {
        after = next;
        next = next.nextElementSibling;
      }
      if (after)
        target = after.nextElementSibling || "end";
    }
    if (target)
      animateReorder(container, () => {
        if (target === "end")
          container.appendChild(item);
        else
          container.insertBefore(item, target);
      }, item);

    item.style.transform = `translateY(${top - item.offsetTop}px)`;
  }

  function endDrag() {
    const d = drag;
    drag = null;
    if (!d.started)
      return;
    cancelAnimationFrame(d.frame);
    try { d.handle.releasePointerCapture(d.pointerId); } catch (err) { }
    document.body.classList.remove("dragging-panel");
    // the click that ends a drag must not open/close the panel
    const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
    // settle into the new place
    const item = d.item;
    item.offsetHeight;
    item.style.transition = `transform ${reorderDuration}ms ease`;
    item.style.transform = "";
    setTimeout(() => {
      item.classList.remove("dragging");
      item.style.transition = "";
    }, reorderDuration);
    const order = [...container.children];
    if (order.some((el, i) => el !== d.startOrder[i]))
      item.dispatchEvent(new CustomEvent("reorder", { bubbles: true }));
  }
}

export { animateReorder, moveItem, enableDragReorder };
