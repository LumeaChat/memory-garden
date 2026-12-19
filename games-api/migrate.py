"""Explicit staging schema upgrades and expiry maintenance."""
import argparse
import os

from economy import CARD_ORDERS

from sqlalchemy import Integer, Table, Column, MetaData, func, select

from app import CloudSave, EconomyEvent, EconomySave, Library, PendingEmail, Player, PlayerProfile, RateLimit, TermsAcceptance, Ticket, cleanup, make_engine, now

from commerce import RefundDecision, RefundEvidence, RetainedPurchase, SupplyConsent, TABLES as commerce_tables

versions = Table("mystic_schema_versions", MetaData(), Column("version", Integer, primary_key=True))
migrations = ((Player.__table__, Ticket.__table__, Library.__table__), (RateLimit.__table__,), (CloudSave.__table__,),
              (EconomySave.__table__, EconomyEvent.__table__), commerce_tables, (),
              (TermsAcceptance.__table__, SupplyConsent.__table__),
              (PlayerProfile.__table__, PendingEmail.__table__, RetainedPurchase.__table__),
              (RefundEvidence.__table__, RefundDecision.__table__))


def upgrade(engine):
    with engine.begin() as connection:
        versions.create(connection, checkfirst=True)
        applied = set(connection.scalars(select(versions.c.version)))
        for number, tables in enumerate(migrations, 1):
            if number in applied:
                continue
            for table in tables:
                table.create(connection, checkfirst=True)
            if number == 6:
                saves, events = EconomySave.__table__, EconomyEvent.__table__
                scope = (events.c.player_id, events.c.game, events.c.sanctuary)
                earned = {(player, game, world): total for player, game, world, total in connection.execute(
                    select(*scope, func.sum(events.c.crystals))
                    .where(events.c.operation == "completion").group_by(*scope))}
                for row in connection.execute(select(saves.c.player_id, saves.c.game, saves.c.sanctuary, saves.c.state)):
                    state = dict(row.state)
                    state.setdefault("cardOrder", CARD_ORDERS[row.sanctuary][row.game])
                    state.setdefault("earnedCrystals", earned.get((row.player_id, row.game, row.sanctuary), 0))
                    connection.execute(saves.update().where(
                        saves.c.player_id == row.player_id, saves.c.game == row.game,
                        saves.c.sanctuary == row.sanctuary).values(state=state))
            connection.execute(versions.insert().values(version=number))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["upgrade", "cleanup"])
    args = parser.parse_args()
    engine = make_engine(os.environ["MYSTIC_DATABASE_URL"])
    if args.command == "upgrade":
        upgrade(engine)
    else:
        with engine.begin() as connection:
            cleanup(connection, now())
