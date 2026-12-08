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

    // LinkedIn's export has two columns: a narrow sidebar on the left and the main column on the right.
    // Sample data only (not from a real profile).
    private static final List<String> SIDEBAR = List.of(
            "Contact",
            "sam.lee@example.com",
            "Top Skills",
            "Python",
            "React");
    private static final List<String> MAIN = List.of(
            "Sam Lee",
            "Full-stack developer",
            "Summary",
            "Developer who builds small, fast web apps with clean code.",
            "I enjoy testing, APIs and working closely with designers.",
            "Experience",
            "Globex Solutions",
            "Software Developer Intern",
            "June 2024 - August 2024 (3 months)",
            "Pune, Maharashtra, India",
            "Built an internal dashboard with React and a Python REST API.",
            "Wrote unit tests that raised coverage to 80%.",
            "Education",
            "City Institute of Technology",
            "Bachelor of Engineering, Information Technology · (2021 - 2025)");

    @Test
    void parsesExperienceFromTwoColumnLinkedInLayout() throws IOException {
        LinkedInImportResult result = service.parse(new ByteArrayInputStream(twoColumnPdf(SIDEBAR, MAIN)));

        assertNull(result.warning());

        ItemRequest job = only(result.items(), ResumeItemType.EXPERIENCE);
        assertEquals("Software Developer Intern", job.title());
        assertEquals("Globex Solutions", job.organization());
        assertEquals("Pune, Maharashtra, India", job.location());
        assertEquals(LocalDate.of(2024, 6, 1), job.startDate());
        assertEquals(LocalDate.of(2024, 8, 1), job.endDate());
        // Both description lines, and nothing from the Education section below it.
        assertEquals("Built an internal dashboard with React and a Python REST API.\n"
                + "Wrote unit tests that raised coverage to 80%.", job.description());

        ItemRequest school = only(result.items(), ResumeItemType.EDUCATION);
        assertEquals("City Institute of Technology", school.organization());

        List<String> skills = result.items().stream()
                .filter(i -> i.type() == ResumeItemType.SKILL).map(ItemRequest::title).toList();
        assertEquals(List.of("Python", "React"), skills);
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

    // Like pdf(), but writes the sidebar lines at the left edge and the main lines at x = 220
    // (past the parser's 30% sidebar boundary), the way LinkedIn lays out its export.
    private static byte[] twoColumnPdf(List<String> sidebar, List<String> main) throws IOException {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                writeColumn(cs, sidebar, 30);
                writeColumn(cs, main, 220);
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    private static void writeColumn(PDPageContentStream cs, List<String> lines, float x) throws IOException {
        cs.beginText();
        cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 9);
        cs.newLineAtOffset(x, 750);
        for (String line : lines) {
            cs.showText(line);
            cs.newLineAtOffset(0, -14);
        }
        cs.endText();
    }
}
