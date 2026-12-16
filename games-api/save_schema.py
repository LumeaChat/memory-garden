"""Bounded format for provisional Tree of Life snapshots."""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

MAX_SAVE_BYTES = 512 * 1024
Level = Annotated[int, Field(ge=1, le=100)]
Moves = Annotated[int, Field(ge=0, le=100000)]
Count = Annotated[int, Field(ge=0, le=30)]
Tile = Annotated[int, Field(ge=0, le=9)]
Index = Annotated[int, Field(ge=0, le=19)]
Position = tuple[Annotated[int, Field(ge=0, le=3)], Annotated[int, Field(ge=0, le=2)]]
PlayerID = Annotated[str, Field(pattern=r"^[a-f0-9]{48}$")]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Round(StrictModel):
    id: str = Field(pattern=r"^[a-z0-9-]{8,64}$")
    level: Level
    moves: Moves
    sound: bool
    peekUses: Annotated[int, Field(ge=0, le=2)]
    assisted: bool
    won: Literal[False]


class Memory(Round):
    mode: Literal["classic", "memory", "timed"]
    deck: list[Tile] = Field(min_length=12, max_length=20)
    found: list[Index] = Field(max_length=19)
    opened: list[Index] = Field(max_length=1)
    clockLeft: float = Field(ge=0, le=100000)
    clockTotal: float = Field(ge=60000, le=100000)
    clockExpired: bool

    @model_validator(mode="after")
    def check_board(self):
        pairs = min(10, 6 + (self.level - 1) // 2)
        found = set(self.found)
        if (len(self.deck) != 2 * pairs or any(self.deck.count(i) != 2 for i in range(pairs))
                or len(found) != len(self.found) or any(i >= len(self.deck) for i in self.found + self.opened)
                or len(found) >= len(self.deck) or found.intersection(self.opened)
                or any(sum(self.deck[i] == tile for i in found) not in (0, 2) for tile in range(pairs))
                or self.clockTotal != pairs * 10000 or self.clockLeft > self.clockTotal):
            raise ValueError("Invalid memory board")
        return self


class Shelf(StrictModel):
    front: list[Tile | None] = Field(min_length=3, max_length=3)
    back: list[Annotated[list[Tile], Field(max_length=30)]] = Field(min_length=3, max_length=3)


Shelves = Annotated[list[Shelf], Field(min_length=4, max_length=4)]


class Undo(StrictModel):
    shelves: Shelves
    moves: Moves
    matched: Count


class Treasures(Round):
    mode: Literal["easy", "medium", "hard"]
    matched: Count
    total: Annotated[int, Field(ge=1, le=30)]
    moveLimit: Annotated[int, Field(ge=1, le=200)]
    shelves: Shelves
    initial: Shelves
    selected: Position | None
    history: list[Undo] = Field(max_length=200)

    @model_validator(mode="after")
    def check_board(self):
        def count(shelves):
            return sum(sum(tile is not None for tile in shelf.front)
                       + sum(map(len, shelf.back)) for shelf in shelves)

        expected = min(30, {"easy": 4, "medium": 6, "hard": 10}[self.mode] + (self.level - 1) // 2)
        if (self.total != expected or self.matched >= self.total or self.moves > self.moveLimit or len(self.history) != self.moves
                or count(self.initial) != self.total * 3 or count(self.shelves) != (self.total - self.matched) * 3
                or any(item.moves != i or item.matched > self.matched
                       or count(item.shelves) != (self.total - item.matched) * 3
                       for i, item in enumerate(self.history))
                or self.selected is not None and self.shelves[self.selected[0]].front[self.selected[1]] is None):
            raise ValueError("Invalid treasure board")
        return self


class SaveData(StrictModel):
    version: Literal[1]
    completedThrough: Annotated[int, Field(ge=0, le=100)]
    rounds: list[Memory | Treasures] = Field(max_length=100)

    @model_validator(mode="after")
    def check_levels(self):
        levels = {round.level for round in self.rounds}
        if len(levels) != len(self.rounds) or any(level > self.completedThrough + 1 for level in levels):
            raise ValueError("Invalid round levels")
        return self


class SaveWrite(StrictModel):
    player: PlayerID
    revision: int = Field(ge=0, lt=2147483647)
    mutation: str = Field(pattern=r"^[a-f0-9-]{36}$")
    data: SaveData
