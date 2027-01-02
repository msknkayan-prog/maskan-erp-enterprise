-- Expand the protected price source without altering RLS or deleting stable item IDs.
ALTER TABLE public.maskan_mep_price_basket
  DROP CONSTRAINT maskan_mep_price_basket_trade_check,
  ADD CONSTRAINT maskan_mep_price_basket_trade_check
    CHECK (trade IN ('سباكة','كهرباء','تكييف','عظم','أخرى'));
ALTER TABLE public.maskan_mep_price_basket
  ADD COLUMN superseded_by integer REFERENCES public.maskan_mep_price_basket(id),
  ADD CONSTRAINT maskan_mep_price_basket_superseded_check CHECK (superseded_by IS NULL OR superseded_by <> id);
COMMENT ON COLUMN public.maskan_mep_price_basket.superseded_by IS 'A retained historical source ID superseded by a canonical active item; exclude from new selections, retain for existing links.';
