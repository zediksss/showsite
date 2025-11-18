-- ВНИМАНИЕ: Этот скрипт удаляет ВСЕ данные! 
-- Используйте только для полной очистки и переинициализации БД

-- Удалить данные в правильном порядке (от зависимых таблиц к независимым)
DELETE FROM players;
DELETE FROM game_sessions;
DELETE FROM quizzes;

-- Убедиться что realtime включен на всех таблицах
ALTER PUBLICATION supabase_realtime SET TABLE quizzes;
ALTER PUBLICATION supabase_realtime SET TABLE game_sessions;
ALTER PUBLICATION supabase_realtime SET TABLE players;

-- Установить REPLICA IDENTITY для правильной работы realtime
ALTER TABLE quizzes REPLICA IDENTITY FULL;
ALTER TABLE game_sessions REPLICA IDENTITY FULL;
ALTER TABLE players REPLICA IDENTITY FULL;
