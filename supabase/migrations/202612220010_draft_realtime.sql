-- Publish live draft clocks, bids, and future pick transfers to realtime subscribers.
alter publication supabase_realtime add table public.drafts;
alter publication supabase_realtime add table public.auction_bids;
alter publication supabase_realtime add table public.future_draft_picks;
