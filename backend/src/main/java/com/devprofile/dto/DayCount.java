package com.devprofile.dto;

import java.time.LocalDate;

// Activity on one day, e.g. {"date":"2026-12-01","count":4}. Only days with count > 0 are listed.
public record DayCount(LocalDate date, int count) {
}
