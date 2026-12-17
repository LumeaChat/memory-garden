"""Regression coverage for issued Treasures layouts and historical records."""
from copy import deepcopy
from uuid import uuid4

import pytest
from fastapi import HTTPException

import economy
from test_economy import solutions  # noqa: F401


def test_all_approved_treasure_solutions_replay_on_server(solutions):
    for mode, boards in solutions.items():
        for level, board in enumerate(boards, 1):
            round_ = economy.canonical("treasures", level, mode, str(uuid4()))
            assert round_["puzzleVersion"] == (1 if mode == "easy" else 2)
            assert len(round_["shelves"]) == {"easy": 4, "medium": 5, "hard": 6}[mode]
            for source, target, _ in board["solution"]:
                economy.treasure_action(round_, [0, source, target])
                if round_["won"]:
                    break
            assert round_["won"], (mode, level)
            assert round_["moves"] <= round_["moveLimit"]
            assert all(not any(shelf["back"]) for shelf in round_["shelves"])


@pytest.mark.parametrize("mode", ["medium", "hard"])
def test_unversioned_saves_keep_board_version_on_replay_and_restart(mode):
    original = economy.canonical("treasures", 1, mode, str(uuid4()), 1)
    del original["puzzleVersion"]  # Data persisted before version two.
    state = economy.blank()
    state["rounds"][original["id"]] = original
    front = [tile for shelf in original["shelves"] for tile in shelf["front"]]
    source = next(index for index, tile in enumerate(front) if tile is not None)
    destination = front.index(None)
    submitted = economy.SubmittedRound(id=original["id"], actions=[[0, source, destination], [2]], sound=True)
    restored = economy.apply_actions("treasures", original, submitted, 0)
    assert restored["shelves"] == original["initial"]
    assert restored["moves"] == 0
    with pytest.raises(HTTPException) as error:
        economy.apply_actions("treasures", original, submitted.model_copy(update={"selected": (4, 0)}), 0)
    assert error.value.status_code == 422
    with pytest.raises(HTTPException) as error:
        economy.treasure_action(deepcopy(original), [0, source, 12])
    assert error.value.status_code == 422

    payload = economy.EconomyWrite(
        player="0" * 48, revision=0, mutation=str(uuid4()),
        data=economy.EconomyData(version=1, completedThrough=0, rounds=[submitted]),
        command=economy.Start(type="start", level=1, mode=mode, replaces=original["id"]),
    )
    economy.apply("treasures", state, payload)
    restarted = next(iter(state["rounds"].values()))
    assert restarted["puzzleVersion"] == 1
    assert restarted["shelves"] == original["initial"]


def test_old_and_new_records_compare_separately_and_share_the_award_cap():
    state = economy.blank()
    legacy = {"id": str(uuid4()), "level": 1, "mode": "hard", "moves": 12, "assisted": False}
    expanded = {**legacy, "id": str(uuid4()), "puzzleVersion": 2, "moves": 11}
    assert economy.award(state, legacy)["coins"] == 3
    assert economy.award(state, expanded)["earned"] == []
    assert economy.award(state, {**expanded, "moves": 10})["earned"] == ["record-crystal"]
    assert economy.award(state, {**legacy, "moves": 9})["earned"] == []
    assert state["records"] == {"1:1:hard": 9, "2:1:hard": 10}
