"""Canonical free-game replay and the server-owned per-game Tree of Life economy."""
import gzip
import json
from copy import deepcopy
from pathlib import Path
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import HTTPException
from pydantic import Field

from save_schema import PlayerID, StrictModel

with gzip.open(Path(__file__).with_name("treasure-boards-v1.json.gz"), "rt") as fixture:
    LEGACY_BOARDS = json.load(fixture)
with gzip.open(Path(__file__).with_name("treasure-boards-v2.json.gz"), "rt") as fixture:
    BOARDS = {"easy": LEGACY_BOARDS["easy"], **json.load(fixture)}
CARD_ORDERS = json.loads(Path(__file__).with_name("card-orders-v1.json").read_text())
WORLDS = ("life", "moon", "tropical", "forest")
Level = Annotated[int, Field(ge=1, le=500)]
MODES = {"memory": {"classic": 2, "memory": 0}, "treasures": {"easy": 0, "medium": 1, "hard": 2}}
COINS = {"classic": 1, "memory": 1, "timed": 1, "easy": 1, "medium": 2, "hard": 3}
MILESTONES = (25, 75, 150, 250, 375, 500)
MAX_ACTIONS = 1200
RoundID = Annotated[str, Field(pattern=r"^[a-f0-9-]{36}$")]


class Start(StrictModel):
    type: Literal["start"]
    level: Level
    mode: Literal["classic", "memory", "timed", "easy", "medium", "hard"]
    replaces: RoundID | None


class Timer(StrictModel):
    type: Literal["timer"]
    round: RoundID
    operation: Literal["resume", "pause", "flip"]
    tile: Annotated[int, Field(ge=0, le=19)] | None = None


class Peek(StrictModel):
    type: Literal["peek"]
    round: RoundID


class Exchange(StrictModel):
    type: Literal["exchange"]


class SubmittedRound(StrictModel):
    id: RoundID
    actions: list[Annotated[list[int], Field(min_length=1, max_length=3)]] = Field(max_length=MAX_ACTIONS)
    sound: bool
    selected: tuple[Annotated[int, Field(ge=0, le=5)], Annotated[int, Field(ge=0, le=2)]] | None = None


class EconomyData(StrictModel):
    version: Literal[1]
    completedThrough: Annotated[int, Field(ge=0, le=500)]
    rounds: list[SubmittedRound] = Field(max_length=500)


class EconomyWrite(StrictModel):
    player: PlayerID
    revision: int = Field(ge=0, lt=2147483647)
    mutation: RoundID
    data: EconomyData
    command: Annotated[Start | Peek | Exchange | Timer, Field(discriminator="type")] | None = None


def blank():
    return {"completed": 0, "coins": 0, "crystals": 0, "earnedCrystals": 0, "cards": [], "records": {},
            "recordAwards": [], "purchases": {}, "rounds": {}, "receipt": None}


def reject(detail="This action is invalid for the issued round."):
    raise HTTPException(422, detail)


def memory_deck(level):
    pairs = min(10, 6 + (level - 1) // 2)
    deck = list(range(pairs)) * 2
    seed = (level * 2654435761) & 0xFFFFFFFF
    for i in range(len(deck) - 1, 0, -1):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        swap = seed % (i + 1)
        deck[i], deck[swap] = deck[swap], deck[i]
    return deck


def canonical(game, level, mode, round_id, puzzle_version=None):
    common = {"id": round_id, "level": level, "mode": mode, "moves": 0, "peekUses": 0,
              "assisted": False, "won": False, "sound": True, "actions": []}
    if game == "memory":
        deck = memory_deck(level)
        clock = len(deck) * 5000
        return {**common, "deck": deck, "found": [], "opened": [], "clockLeft": clock,
                "clockTotal": clock, "clockExpired": False}
    if puzzle_version is None:
        puzzle_version = 1 if mode == "easy" else 2
    board = (LEGACY_BOARDS if puzzle_version == 1 else BOARDS)[mode][level - 1]
    return {**common, "puzzleVersion": puzzle_version, "total": board["total"], "moveLimit": board["moveLimit"],
            "shelves": deepcopy(board["shelves"]), "initial": board["shelves"],
            "selected": None, "matched": 0, "history": []}


def memory_action(round_, action):
    if len(action) != 2 or action[0] != 0:
        reject()
    index = action[1]
    if not 0 <= index < len(round_["deck"]) or index in round_["found"] or index in round_["opened"]:
        reject()
    round_["opened"].append(index)
    if len(round_["opened"]) == 2:
        first, second = round_["opened"]
        round_["moves"] += 1
        if round_["deck"][first] == round_["deck"][second]:
            round_["found"].extend([first, second])
        round_["opened"].clear()
    round_["won"] = len(round_["found"]) == len(round_["deck"])


def reveal(shelf, slot):
    if shelf["front"][slot] is None and shelf["back"][slot]:
        shelf["front"][slot] = shelf["back"][slot].pop(0)


def treasure_action(round_, action):
    if action == [2] and round_["history"]:
        round_.update(round_["history"].pop())
        round_["assisted"] = True
        return
    if len(action) != 3 or action[0] != 0 or round_["moves"] >= round_["moveLimit"]:
        reject()
    source, target = action[1:]
    shelves = round_["shelves"]
    slot_count = 3 * len(shelves)
    if not 0 <= source < slot_count or not 0 <= target < slot_count:
        reject()
    a, i = divmod(source, 3)
    b, j = divmod(target, 3)
    tile = shelves[a]["front"][i]
    if tile is None or shelves[b]["front"][j] is not None:
        reject()
    round_["history"].append({"shelves": deepcopy(shelves), "moves": round_["moves"], "matched": round_["matched"]})
    shelves[a]["front"][i] = None
    shelves[b]["front"][j] = tile
    reveal(shelves[a], i)
    round_["moves"] += 1
    for shelf in shelves:
        row = shelf["front"]
        while row[0] is not None and row[1] == row[0] == row[2]:
            row[:] = [None] * 3
            round_["matched"] += 1
            for slot in range(3):
                reveal(shelf, slot)
    round_["won"] = round_["matched"] == round_["total"]


def can_peek(game, round_):
    if round_["won"]:
        return False
    if game == "memory":
        return round_["mode"] == "classic" and not round_["opened"]
    return any(any(shelf["back"]) for shelf in round_["shelves"])


def apply_actions(game, previous, submitted, purchased):
    # Previous checkpoints contain only replayed state. Process the appended suffix.
    actions = submitted.actions
    past = previous["actions"]
    if actions[:len(past)] != past:
        reject("Saved actions cannot be removed or replaced.")
    round_ = deepcopy(previous)
    for action in actions[len(past):]:
        if round_["won"]:
            reject()
        if action == [1]:
            if not can_peek(game, round_) or round_["peekUses"] >= MODES[game][round_["mode"]] + purchased:
                reject("There is no peek available for this round.")
            round_["peekUses"] += 1
            round_["assisted"] = True
        elif game == "memory":
            memory_action(round_, action)
        else:
            treasure_action(round_, action)
    round_["actions"] = actions
    round_["sound"] = submitted.sound
    if game == "treasures":
        selected = submitted.selected
        if selected and (selected[0] >= len(round_["shelves"]) or round_["shelves"][selected[0]]["front"][selected[1]] is None):
            reject("That treasure is no longer available.")
        round_["selected"] = list(selected) if selected else None
    return round_


def award(state, round_):
    level, mode = round_["level"], round_["mode"]
    first = level == state["completed"] + 1
    earned = []
    coins = COINS[mode] if first else 0
    if first:
        state["completed"] = level
        state["coins"] += coins
        if level % 25 == 0:
            earned.append("milestone-crystal")
        if level in MILESTONES:
            state["cards"].append(level)
            earned.append(f"card-{level}")
        if level == 100:
            earned.append("completion-crystal")
        if level == 500:
            earned.extend(["sanctuary-crystal"] * 2)
    # The canonical puzzle is fixed by game, round format, level and mode.
    record = f"{round_.get('puzzleVersion', 1)}:{level}:{mode}"
    award_key = f"{level}:{mode}"
    if not round_["assisted"]:
        previous = state["records"].get(record)
        if previous is not None and round_["moves"] < previous and award_key not in state["recordAwards"]:
            earned.append("record-crystal")
            state["recordAwards"].append(award_key)
        if previous is None or round_["moves"] < previous:
            state["records"][record] = round_["moves"]
    crystals = sum(not reward.startswith("card-") for reward in earned)
    state["crystals"] += crystals
    state["earnedCrystals"] = state.get("earnedCrystals", 0) + crystals
    return {"id": round_["id"], "first": first, "earned": earned, "coins": coins}


def time_left(round_, now):
    timer = round_["timer"]
    started = timer["started"]
    return max(0, timer["remaining"] - (max(0, now - started) if started is not None else 0))


def visible_round(round_, now):
    if round_["mode"] != "timed":
        return round_
    left = time_left(round_, now)
    return {**round_, "clockLeft":left, "clockExpired":left == 0,
            "clockRunning":round_["timer"]["started"] is not None and left > 0}


def timer_command(state, command, received, now):
    round_ = state["rounds"].get(command.round)
    if not round_ or round_["mode"] != "timed" or ((command.operation == "flip") != (command.tile is not None)):
        reject("Invalid timed round operation.")
    timer = round_["timer"]
    # Requests received out of order cannot backdate a transition.
    at = max(received, timer["last"])
    left = time_left(round_, at)
    if not left:
        timer.update(remaining=0, started=None, last=at)
        return
    if command.operation == "pause":
        timer.update(remaining=left, started=None, last=at)
    elif command.operation == "resume":
        if timer["started"] is None:
            start = max(now, at)
            timer.update(started=start, last=start)
    else:
        if timer["started"] is None:
            reject("Resume the timer before turning a tile.")
        if len(round_["actions"]) >= MAX_ACTIONS:
            reject("This round reached the verified action limit.")
        action = [0, command.tile]
        memory_action(round_, action)
        round_["actions"].append(action)
        timer["last"] = at
        if round_["won"]:
            state["receipt"] = {**award(state, round_), "round":visible_round(round_, at)}
            del state["rounds"][command.round]


def apply(game, state, payload, cap=100, *, timed_enabled=False, received=0, now=0):
    if payload.data.completedThrough != state["completed"]:
        reject("Only verified rounds advance progress.")
    rounds = state["rounds"]
    submitted = {item.id: item for item in payload.data.rounds}
    if len(submitted) != len(payload.data.rounds) or set(submitted) != set(rounds):
        reject("Use an issued round to update your save.")
    state["receipt"] = None
    for key, submission in submitted.items():
        if rounds[key]["level"] > min(cap, state["completed"] + 1):
            reject("This round is unavailable for verified account play.")
        previous = rounds[key]
        if previous["mode"] == "timed":
            if submission.actions != previous["actions"]:
                reject("Use the verified timer to turn tiles.")
            previous["sound"] = submission.sound
            continue
        round_ = apply_actions(game, previous, submission, state["purchases"].get(key, 0))
        if not round_["won"]:
            rounds[key] = round_
            continue
        if state["receipt"] or payload.command is not None:
            reject("Save each completed round before starting another operation.")
        state["receipt"] = award(state, round_)
        if game == "treasures":
            # A reload after cloud verification can still display this settled win.
            state["receipt"]["round"] = {**round_, "history": [], "actions": []}
        del rounds[key]
        state["purchases"].pop(key, None)

    command = payload.command
    if isinstance(command, Timer):
        if game != "memory" or not timed_enabled:
            reject("Verified timed play is unavailable.")
        timer_command(state, command, received, now)
    elif isinstance(command, Start):
        valid_mode = command.mode in MODES[game] or game == "memory" and timed_enabled and command.mode == "timed"
        if not valid_mode or command.level > min(cap, state["completed"] + 1):
            reject("This mode or level is unavailable for verified account play.")
        replaced = next((r["id"] for r in rounds.values() if r["level"] == command.level), None)
        if replaced != command.replaces:
            reject("Confirm which saved round to replace.")
        puzzle_version = None
        if replaced:
            if game == "treasures" and rounds[replaced]["mode"] == command.mode:
                puzzle_version = rounds[replaced].get("puzzleVersion", 1)
            if rounds[replaced]["mode"] == "timed" and time_left(rounds[replaced], max(received, rounds[replaced]["timer"]["last"])):
                reject("Resume the existing timed round. Its time cannot be reset.")
            del rounds[replaced]
            state["purchases"].pop(replaced, None)
        key = str(uuid4())
        round_ = canonical(game, command.level, command.mode, key, puzzle_version)
        if command.mode == "timed":
            round_["timer"] = {"remaining":round_["clockTotal"], "started":None, "last":now}
        rounds[key] = round_
    elif isinstance(command, Peek):
        round_ = rounds.get(command.round)
        paid = state["purchases"].get(command.round, 0)
        if not round_ or not can_peek(game, round_) or round_["peekUses"] != MODES[game][round_["mode"]] + paid:
            reject("Use available peeks before buying an extra peek.")
        spend(state, 5)
        state["purchases"][command.round] = paid + 1
    elif isinstance(command, Exchange):
        spend(state, 200)
        state["crystals"] += 1


def spend(state, price):
    if state["coins"] < price:
        reject(f"You need {price} Mystic Coins.")
    state["coins"] -= price
