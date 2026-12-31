-- Disposable cluster only. Narrow capability for the pinned commerce transaction.
CREATE FUNCTION identity_stage.spend_crystals(player text, product text, sanctuary text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
    account text := 'player:' || encode(sha256(convert_to('mystic-stage2/'||player,'UTF8')), 'hex');
BEGIN
    IF product NOT IN ('memory','treasures') OR sanctuary NOT IN ('moon','forest','tropical')
       OR (SELECT coalesce(sum((changes::jsonb->>'crystals')::int),0)
           FROM mystic.ledger WHERE owner=account) < 10 THEN
        RETURN false;
    END IF;
    INSERT INTO mystic.ledger VALUES(account,'sanctuary:'||product||':'||sanctuary,product,'{"crystals":-10}');
    RETURN true;
END $$;
