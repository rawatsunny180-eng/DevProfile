package com.devprofile.dto;

import com.devprofile.model.ResumeItem;
import com.devprofile.model.ResumeItemType;
import java.time.LocalDate;

public record ItemDto(Long id, ResumeItemType type, String title, String organization, String location,
        LocalDate startDate, LocalDate endDate, String description, String grade, int sortOrder) {

    public static ItemDto from(ResumeItem i) {
        return new ItemDto(i.getId(), i.getType(), i.getTitle(), i.getOrganization(), i.getLocation(),
                i.getStartDate(), i.getEndDate(), i.getDescription(), i.getGrade(), i.getSortOrder());
    }
}
