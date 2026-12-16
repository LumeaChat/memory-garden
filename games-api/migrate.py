"""Explicit staging schema upgrades and expiry maintenance."""
import argparse
import os

from sqlalchemy import Integer, Table, Column, MetaData, select

from app import CloudSave, EconomyEvent, EconomySave, Library, Player, RateLimit, Ticket, cleanup, make_engine, now

from commerce import TABLES as commerce_tables

versions = Table("mystic_schema_versions", MetaData(), Column("version", Integer, primary_key=True))
migrations = ((Player.__table__, Ticket.__table__, Library.__table__), (RateLimit.__table__,), (CloudSave.__table__,),
              (EconomySave.__table__, EconomyEvent.__table__), commerce_tables)


def upgrade(engine):
    with engine.begin() as connection:
        versions.create(connection, checkfirst=True)
        applied = set(connection.scalars(select(versions.c.version)))
        for number, tables in enumerate(migrations, 1):
            if number in applied:
                continue
            for table in tables:
                table.create(connection, checkfirst=True)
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
