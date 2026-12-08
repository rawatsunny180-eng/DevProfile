package com.devprofile.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

// Hibernate creates the resume_item table with a CHECK constraint listing the item types it knew
// at that time, e.g. CHECK (type IN ('EXPERIENCE', ..., 'SKILL')). "ddl-auto: update" never changes
// that constraint later, so new types such as ACHIEVEMENT would be rejected by an older database.
// This drops it after Hibernate has set up the tables; the Java enum still limits the values.
// "IF EXISTS" twice makes it safe on every startup and on a fresh database.
@Component
public class DropTypeCheckConstraint implements ApplicationRunner {

    private final JdbcTemplate jdbc;

    public DropTypeCheckConstraint(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        jdbc.execute("ALTER TABLE IF EXISTS resume_item DROP CONSTRAINT IF EXISTS resume_item_type_check");
    }
}
