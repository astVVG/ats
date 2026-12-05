import {
  closestCorners,
  type CollisionDetection,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { isColumnId } from "@/features/board/board-dnd";
import type { Stage } from "@/shared/lib/stages";

type Box = { left: number; right: number; top: number; bottom: number };

/** A column as painted, header included. */
type ColumnBox = Box & {
  stage: Stage;
  /** The scrolling row: what it clips cannot be pointed at. */
  visible: Box;
  container: DroppableContainer;
};

/** Painted columns, from left to right. */
function columnBoxes(containers: readonly DroppableContainer[]): ColumnBox[] {
  const boxes: ColumnBox[] = [];
  for (const container of containers) {
    const section = container.node.current?.closest("[data-stage]");
    const row = section?.parentElement;
    if (!isColumnId(container.id) || !section || !row) {
      continue;
    }
    const { left, right, top, bottom } = section.getBoundingClientRect();
    boxes.push({
      stage: container.id,
      left,
      right,
      top,
      bottom,
      visible: row.getBoundingClientRect(),
      container,
    });
  }
  return boxes.sort((a, b) => a.left - b.left);
}

function contains(box: Box, { x, y }: { x: number; y: number }) {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/** The column a card is in, going by its horizontal center. */
function nearestColumn(boxes: readonly ColumnBox[], x: number) {
  const distance = (box: Box) => Math.max(box.left - x, x - box.right, 0);
  return [...boxes].sort((a, b) => distance(a) - distance(b)).at(0);
}

function cardsOf(containers: readonly DroppableContainer[], stage: Stage) {
  return containers.filter(
    (c) => c.data.current?.sortable?.containerId === stage,
  );
}

/**
 * The column is chosen first, by the pointer (by the card with the keyboard),
 * and only then the closest card in it. Columns do not move sideways while the
 * preview rearranges cards, so the choice cannot flip back and forth between
 * two columns. A pointer outside every column is over nothing.
 */
export const boardCollisionDetection: CollisionDetection = (args) => {
  const { collisionRect, droppableContainers, pointerCoordinates } = args;
  const boxes = columnBoxes(droppableContainers);
  const column = pointerCoordinates
    ? boxes.find(
        (box) =>
          contains(box, pointerCoordinates) &&
          contains(box.visible, pointerCoordinates),
      )
    : nearestColumn(boxes, collisionRect.left + collisionRect.width / 2);
  if (!column) {
    return [];
  }
  const cards = cardsOf(droppableContainers, column.stage);
  return cards.length > 0
    ? closestCorners({ ...args, droppableContainers: cards })
    : [
        {
          id: column.stage,
          data: { droppableContainer: column.container, value: 0 },
        },
      ];
};

/**
 * Left and right go to the next column, empty or not; up and down are left to
 * dnd-kit. Its sideways search would first pick the card's own column, whose
 * edge is a few pixels to the left of the card, and seem to do nothing.
 */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (
  event,
  args,
) => {
  if (event.code !== "ArrowLeft" && event.code !== "ArrowRight") {
    return sortableKeyboardCoordinates(event, args);
  }
  event.preventDefault();
  const { collisionRect, droppableContainers, droppableRects } = args.context;
  if (!collisionRect) {
    return undefined;
  }
  const containers = droppableContainers.getEnabled();
  const boxes = columnBoxes(containers);
  const current = nearestColumn(
    boxes,
    collisionRect.left + collisionRect.width / 2,
  );
  if (!current) {
    return undefined;
  }
  const step = event.code === "ArrowLeft" ? -1 : 1;
  const next = boxes[boxes.indexOf(current) + step];
  if (!next) {
    return undefined;
  }
  // The card at the most similar height, or the middle of an empty column.
  const distance = (top: number) => Math.abs(top - collisionRect.top);
  const closest = cardsOf(containers, next.stage)
    .flatMap((c) => droppableRects.get(c.id) ?? [])
    .sort((a, b) => distance(a.top) - distance(b.top))
    .at(0);
  return closest
    ? { x: closest.left, y: closest.top }
    : {
        x: (next.left + next.right - collisionRect.width) / 2,
        y: collisionRect.top,
      };
};
