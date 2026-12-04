package com.devprofile;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Entry point. @SpringBootApplication scans this package and sub-packages for components.
@SpringBootApplication
public class DevProfileApplication {

    public static void main(String[] args) {
        // The PostgreSQL driver sends the JVM timezone to the DB; newer Postgres rejects
        // old names like "Asia/Calcutta", so force UTC before anything connects.
        java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("UTC"));
        SpringApplication.run(DevProfileApplication.class, args);
    }
}
