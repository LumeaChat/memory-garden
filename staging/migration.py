"""Operator-only reconciliation. No HTTP route or client-controlled approval."""
import json

from .service import ASSETS, GAMES, Store, conflict, encode


def canonical_net(amounts):
    aliases = {"Golden Gems": "coins", "Mystic Coins": "coins",
               "Rare Gems": "crystals", "Rare Crystals": "crystals"}
    result = {}
    for label, amount in amounts.items():
        key = aliases.get(label, label)
        if key not in ASSETS or type(amount) is not int or not 0 <= amount <= 10**9:
            raise ValueError("Invalid verified amount")
        if key in result and result[key] != amount:
            conflict("Reconcile inconsistent aliases before importing")
        result[key] = amount
    return result


def mosaic_slot(level, catalog_id):
    """Match catalogue/loader.js rewardSlot, never a post-intro route index."""
    if type(level) is not int or level < 1:
        raise ValueError("Invalid level")
    if level == 1:
        return "1"
    if catalog_id == "daisy-original":
        return "daisy-5"
    if catalog_id:
        return catalog_id
    if level <= 5:
        return str(level)
    raise ValueError("Missing stable catalogue ID")


def clear_id(game, slot, stage, world="life"):
    if game not in GAMES or not slot or not stage:
        raise ValueError("Incomplete receipt")
    return encode(["clear", game, world, str(slot), stage])


def reconcile(store: Store, owner, game, source, fingerprint, *, verified_net,
              verified_rights, verified_clears):
    """One reconciled opening per game. All verified_* arguments must come
    independently from trusted records, never from the browser evidence.
    Net is after previous debits. Preserve the audit trail without spending twice.
    """
    if game not in GAMES or not owner.startswith("player:"):
        raise ValueError("Invalid opening")
    verified_net = canonical_net(verified_net)
    verified_clears = sorted(set(verified_clears))
    record = encode(dict(source=source, fingerprint=fingerprint, net=verified_net,
                         rights=verified_rights, clears=verified_clears))
    with store.transaction() as db:
        if not db.execute("""SELECT 1 FROM evidence JOIN guests USING(proof)
                WHERE owner=? AND game=? AND source=? AND fingerprint=?""",
                (owner, game, source, fingerprint)).fetchone():
            raise ValueError("No matching linked snapshot")
        previous = db.execute("SELECT record FROM openings WHERE owner=? AND game=?",
                              (owner, game)).fetchone()
        if previous:
            if previous[0] != record:
                conflict("Different opening already imported. Review overlap.")
            return False
        if db.execute("SELECT 1 FROM ledger WHERE owner=? AND game=?", (owner, game)).fetchone():
            conflict("Existing activity requires reconciliation")
        db.execute("INSERT INTO openings VALUES(?,?,?)", (owner, game, record))
        db.execute("INSERT INTO ledger VALUES(?,?,?,?)",
                   (owner, "opening:"+game, game, encode(verified_net)))
        for key in verified_clears:
            parts = json.loads(key)
            if len(parts) != 5 or parts[:2] != ["clear", game] or key != clear_id(game, parts[3], parts[4], parts[2]):
                raise ValueError("Noncanonical receipt")
            db.execute("INSERT INTO ledger VALUES(?,?,?,?)", (owner, key, game, "{}"))
        return True
