import { schedule } from '@ember/runloop';

/**
 * Column resize handles span the full height of their table. Measuring the table from each
 * handle's insert hook forced one full table layout per resizable column (the header cell had
 * just been made sticky, so every read had to re-lay out). Handles are queued instead and one
 * afterRender pass reads each table once, then writes all of its handles.
 * A hidden table measures 0 and is skipped; the table component's ResizeObserver sets the
 * heights once it is shown.
 */
const pending = new Map();
let scheduled = false;

function flush() {
    scheduled = false;
    const batches = [];
    // Reads first ...
    for (const [table, handles] of pending) {
        batches.push([table.isConnected ? table.offsetHeight : 0, handles]);
    }
    pending.clear();
    // ... then writes.
    for (const [height, handles] of batches) {
        if (!height) continue;
        for (const handle of handles) {
            handle.style.height = `${height}px`;
        }
    }
}

export function queueResizerHeight(table, handle) {
    let handles = pending.get(table);
    if (!handles) {
        handles = new Set();
        pending.set(table, handles);
    }
    handles.add(handle);
    if (!scheduled) {
        scheduled = true;
        schedule('afterRender', flush);
    }
}
