-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_players_session_id ON players(session_id);
CREATE INDEX IF NOT EXISTS idx_players_joined_at ON players(session_id, joined_at);
CREATE INDEX IF NOT EXISTS idx_game_sessions_code ON game_sessions(game_code);
CREATE INDEX IF NOT EXISTS idx_game_sessions_quiz_id ON game_sessions(quiz_id);

-- Optimize queries by analyzing tables
ANALYZE players;
ANALYZE game_sessions;
ANALYZE quizzes;
