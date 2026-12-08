import type {
  ClientRect,
  CollisionDetection,
  DroppableContainer,
  KeyboardCoordinateGetter,
  UniqueIdentifier,
} from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import {
  boardCollisionDetection,
  boardKeyboardCoordinates,
} from "@/features/board/board-collision";
import { STAGES, type Stage } from "@/shared/lib/stages";

// jsdom has no layout, so the geometry of the board is given by hand: columns
// 100 wide and 20 apart, from y=100 to y=400, in a row that shows all of them.

function rect(
  left: number,
  top: number,
  width: number,
  height: number,
): ClientRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

const columnLeft = (stage: Stage) => STAGES.indexOf(stage) * 120;

function place(element: Element, box: ClientRect) {
  element.getBoundingClientRect = () => box as DOMRect;
}

/** The droppables of a board holding `cards` (ids by column). */
function buildBoard(cards: Partial<Record<Stage, number[]>>, rowWidth = 580) {
  const row = document.createElement("div");
  place(row, rect(0, 100, rowWidth, 300));
  const containers: DroppableContainer[] = [];
  const rects = new Map<UniqueIdentifier, ClientRect>();

  function add(
    id: UniqueIdentifier,
    node: HTMLElement,
    box: ClientRect,
    containerId?: Stage,
  ) {
    rects.set(id, box);
    containers.push({
      id,
      key: String(id),
      disabled: false,
      data: {
        current: containerId ? { sortable: { containerId } } : {},
      },
      node: { current: node },
      rect: { current: box },
    });
  }

  for (const stage of STAGES) {
    const section = document.createElement("section");
    section.dataset.stage = stage;
    place(section, rect(columnLeft(stage), 100, 100, 300));
    const list = document.createElement("ul");
    section.append(list);
    row.append(section);
    add(stage, list, rect(columnLeft(stage), 140, 100, 260));
    (cards[stage] ?? []).forEach((id, index) => {
      const item = document.createElement("li");
      list.append(item);
      add(
        id,
        item,
        rect(columnLeft(stage) + 10, 140 + index * 60, 80, 50),
        stage,
      );
    });
  }
  return { containers, rects };
}

/** What the card `101` is over; `pointer` is null when moved by keyboard. */
function overAt(
  board: ReturnType<typeof buildBoard>,
  card: ClientRect,
  pointer: { x: number; y: number } | null,
) {
  const collisions = boardCollisionDetection({
    active: { id: 101 },
    collisionRect: card,
    droppableRects: board.rects,
    droppableContainers: board.containers,
    pointerCoordinates: pointer,
  } as unknown as Parameters<CollisionDetection>[0]);
  return collisions[0]?.id ?? null;
}

const around = (x: number, y: number) => rect(x - 40, y - 25, 80, 50);

// Two arrangements of the preview: the dragged card 101 in one column or the
// other. A decision that changes between them is what looped without end.
const IN_APPLIED = { APPLIED: [101, 102], INTERVIEW: [104, 105] };
const IN_INTERVIEW = { APPLIED: [102], INTERVIEW: [101, 104, 105] };

describe("boardCollisionDetection", () => {
  it.each([
    ["above the columns", { x: 110, y: 20 }],
    ["below them", { x: 50, y: 450 }],
    ["to one side", { x: 700, y: 200 }],
    ["between two columns", { x: 110, y: 200 }],
  ])("is over nothing with the pointer %s", (_, pointer) => {
    for (const cards of [IN_APPLIED, IN_INTERVIEW]) {
      const board = buildBoard(cards);
      expect(overAt(board, around(pointer.x, pointer.y), pointer)).toBeNull();
    }
  });

  it("stays in the pointed column however the preview arranges the cards", () => {
    const pointer = { x: 150, y: 200 };
    // The dragged copy lies mostly over the column to the left.
    const card = around(110, 200);

    expect([104, 105]).toContain(overAt(buildBoard(IN_APPLIED), card, pointer));
    expect([101, 104, 105]).toContain(
      overAt(buildBoard(IN_INTERVIEW), card, pointer),
    );
  });

  it.each([
    ["its left edge", { x: 241, y: 250 }],
    ["its header", { x: 290, y: 110 }],
    ["its bottom", { x: 290, y: 399 }],
  ])("drops into an empty column from %s", (_, pointer) => {
    const board = buildBoard(IN_INTERVIEW);

    expect(overAt(board, around(pointer.x - 60, pointer.y), pointer)).toBe(
      "OFFER",
    );
  });

  it("ignores the part of a column that the row has scrolled out of view", () => {
    const board = buildBoard(IN_APPLIED, 200);

    expect(overAt(board, around(210, 200), { x: 210, y: 200 })).toBeNull();
  });

  it("goes by where the card is when there is no pointer", () => {
    const board = buildBoard(IN_APPLIED);

    expect(overAt(board, around(290, 20), null)).toBe("OFFER");
  });
});

describe("boardKeyboardCoordinates", () => {
  function press(
    code: string,
    cards: Partial<Record<Stage, number[]>>,
    card: ClientRect,
  ) {
    const board = buildBoard(cards);
    return boardKeyboardCoordinates(
      new KeyboardEvent("keydown", { code, cancelable: true }),
      {
        active: 101,
        currentCoordinates: { x: card.left, y: card.top },
        context: {
          collisionRect: card,
          droppableRects: board.rects,
          droppableContainers: { getEnabled: () => board.containers },
        },
      } as unknown as Parameters<KeyboardCoordinateGetter>[1],
    );
  }
  // The card 101 as the first one of HIRED, inside the column padding.
  const inHired = rect(columnLeft("HIRED") + 10, 140, 80, 50);

  it("reaches the empty column to the left with one press", () => {
    expect(press("ArrowLeft", { HIRED: [101] }, inHired)).toEqual({
      x: columnLeft("OFFER") + 10,
      y: 140,
    });
  });

  it("goes to the card at the closest height in the next column", () => {
    const low = rect(columnLeft("INTERVIEW") + 10, 205, 80, 50);

    expect(
      press("ArrowLeft", { APPLIED: [102, 103], INTERVIEW: [101] }, low),
    ).toEqual({ x: columnLeft("APPLIED") + 10, y: 200 });
  });

  it("does not move past the last column", () => {
    const last = rect(columnLeft("REJECTED") + 10, 140, 80, 50);

    expect(press("ArrowRight", { REJECTED: [101] }, last)).toBeUndefined();
  });
});
