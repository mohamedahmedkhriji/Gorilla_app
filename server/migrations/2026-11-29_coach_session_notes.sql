-- Persist coach session notes table so fresh/migrated databases include it upfront.
CREATE TABLE IF NOT EXISTS coach_session_notes (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  coach_id INT NOT NULL,
  user_id INT NOT NULL,
  workout_session_id BIGINT UNSIGNED NULL,
  session_date DATE NOT NULL,
  workout_name VARCHAR(120) NULL,
  note_text TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_coach_session_notes (coach_id, user_id, session_date),
  KEY idx_coach_session_notes_user_date (user_id, session_date),
  KEY idx_coach_session_notes_session (workout_session_id),
  CONSTRAINT fk_coach_session_notes_coach FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_coach_session_notes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
