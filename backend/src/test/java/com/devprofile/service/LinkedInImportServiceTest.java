package com.devprofile.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.devprofile.dto.ItemRequest;
import com.devprofile.dto.LinkedInImportResult;
import com.devprofile.model.ResumeItemType;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

class LinkedInImportServiceTest {

    private final LinkedInImportService service = new LinkedInImportService();

    // A small profile in LinkedIn's layout: headings on their own line, then their content.
    private static final List<String> PROFILE = List.of(
            "Contact",
            "jane.doe@example.com",
            "Top Skills",
            "Java",
            "Spring Boot",
            "Summary",
            "Backend developer who enjoys building reliable web services and clean APIs.",
            "I like working with Java, Spring Boot, PostgreSQL and Docker on real projects.",
            "Experience",
            "Acme Corp",
            "Software Engineer",
            "January 2021 - Present (3 years 11 months)",
            "Bangalore, India",
            "Built REST APIs with Spring Boot and PostgreSQL for internal tools.",
            "Education",
            "State University",
            "Bachelor of Technology, Computer Science (2016 - 2020)");

    @Test
    void parsesExperienceEducationAndSkills() throws IOException {
        LinkedInImportResult result = service.parse(new ByteArrayInputStream(pdf(PROFILE)));

        assertNull(result.warning());

        ItemRequest job = only(result.items(), ResumeItemType.EXPERIENCE);
        assertEquals("Software Engineer", job.title());
        assertEquals("Acme Corp", job.organization());
        assertEquals("Bangalore, India", job.location());
        assertEquals(LocalDate.of(2021, 1, 1), job.startDate());
        assertNull(job.endDate()); // "Present"
        assertTrue(job.description().contains("REST APIs"));

        ItemRequest school = only(result.items(), ResumeItemType.EDUCATION);
        assertEquals("Bachelor of Technology, Computer Science", school.title());
        assertEquals("State University", school.organization());
        assertEquals(LocalDate.of(2016, 1, 1), school.startDate());
        assertEquals(LocalDate.of(2020, 1, 1), school.endDate());

        List<String> skills = result.items().stream()
                .filter(i -> i.type() == ResumeItemType.SKILL).map(ItemRequest::title).toList();
        assertEquals(List.of("Java", "Spring Boot"), skills);
    }

    @Test
    void pdfWithoutTextGivesWarning() throws IOException {
        LinkedInImportResult result = service.parse(new ByteArrayInputStream(pdf(List.of())));

        assertTrue(result.items().isEmpty());
        assertNotNull(result.warning());
    }

    private static ItemRequest only(List<ItemRequest> items, ResumeItemType type) {
        List<ItemRequest> found = items.stream().filter(i -> i.type() == type).toList();
        assertEquals(1, found.size(), "expected one " + type);
        return found.get(0);
    }

    // Writes each line on its own row of a one-page PDF and returns the file's bytes.
    private static byte[] pdf(List<String> lines) throws IOException {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 10);
                cs.newLineAtOffset(50, 750);
                for (String line : lines) {
                    cs.showText(line);
                    cs.newLineAtOffset(0, -16); // move down one row
                }
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
