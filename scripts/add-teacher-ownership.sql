-- Add created_by column to quizzes table to link quizzes to teachers
ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS created_by TEXT NOT NULL DEFAULT 'teacher1';

-- Update existing quizzes to have a default owner
-- You may want to manually update these if you know which teacher created which quiz
UPDATE quizzes
SET created_by = 'teacher1'
WHERE created_by IS NULL OR created_by = '';

-- Create an index for faster queries filtering by created_by
CREATE INDEX IF NOT EXISTS idx_quizzes_created_by ON quizzes(created_by);
