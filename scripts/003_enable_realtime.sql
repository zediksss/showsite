-- Enable Realtime for the players table
-- This allows postgres_changes events to work properly

-- Add the players table to the supabase_realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE players;

-- Ensure the table has replica identity FULL so all columns are sent in updates
ALTER TABLE players REPLICA IDENTITY FULL;

-- Add game_sessions to realtime as well (in case we need it later)
ALTER PUBLICATION supabase_realtime ADD TABLE game_sessions;
ALTER TABLE game_sessions REPLICA IDENTITY FULL;
